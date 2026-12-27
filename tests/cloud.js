import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import http from 'node:http'
import {chromium} from 'playwright-core'
import worker from '../build/worker.js'
import {defaults} from '../src/model.js'
import {reconcile} from '../src/reconcile.js'

const sqlite=new DatabaseSync(':memory:')
sqlite.exec(readFileSync('drizzle/0000_ledgers.sql','utf8'))
sqlite.exec(readFileSync('drizzle/0001_recovery.sql','utf8'))
const DB={prepare(sql){return {bind(...args){return {first:async()=>sqlite.prepare(sql).get(...args),run:()=>({results:sqlite.prepare(sql).all(...args)})}}}},
 async batch(stmts){
  sqlite.exec('BEGIN')
  try{const results=stmts.map(s=>s.run());sqlite.exec('COMMIT');return results}
  catch(e){sqlite.exec('ROLLBACK');throw e}
 }}
// Test-only stand-in for the Sites gateway. No identity selection exists in deployed code.
const sessions=new Map()
const server=http.createServer(async(req,res)=>{
 try{
  const parts=[]
  for await(const c of req)parts.push(c)
  const headers=new Headers(req.headers)
  const who=sessions.get(headers.get('cookie'))
  if(who){
   headers.set('oai-authenticated-user-id',who)
   headers.set('oai-authenticated-user-email',who+'@example.test')
  }
  const response=await worker.fetch(new Request(url+req.url,{headers,method:req.method,body:parts.length?Buffer.concat(parts):undefined}),{DB})
  res.writeHead(response.status,Object.fromEntries(response.headers))
  res.end(Buffer.from(await response.arrayBuffer()))
 }catch(e){console.log(e.message);res.writeHead(500).end()}
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const url='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({channel:'chrome',headless:true})
const client=async(name,phone=false)=>{
 const ctx=await browser.newContext({viewport:phone?{width:390,height:844}:{width:1240,height:820},isMobile:phone,hasTouch:phone})
 await ctx.addCookies([{url,name:'session',value:name}])
 const p=await ctx.newPage()
 p.setDefaultTimeout(6500)
 p.on('pageerror',e=>errors.push(String(e)))
 await p.goto(url)
 await p.locator('.account-btn').waitFor()
 return p
}
const errors=[]
const ready=async p=>p.getByRole('button',{name:'Synced',exact:true}).waitFor()
const click=(p,name)=>p.getByRole('button',{name,exact:true}).click()
const amount=async(p,total)=>p.waitForFunction(value=>document.querySelector('.total')?.innerText===value,'₹'+total+'.00')
const focus=p=>p.evaluate(()=>window.dispatchEvent(new Event('focus')))
async function save(p,n){
 await p.locator('[aria-label="Amount"]').fill(String(n))
 await click(p,'Save expense')
}
try{
 const endpoint=url+'/api/ledger'
 sessions.set('session=one','first')
 sessions.set('session=two','first')
 sessions.set('session=three','second')
 const response=await fetch(endpoint)
 assert.equal(response.status,401)
 assert.match(response.headers.get('cache-control'),/no-store/)
 const post=(account,expected,revision,data=defaults(),origin=url)=>fetch(endpoint,{method:'POST',headers:{cookie:'session='+account,origin,'Content-Type':'application/json','X-Pocketday-Account':expected},body:JSON.stringify({revision,data})})
 assert.equal((await post('none','first',0)).status,401)
 assert.equal((await post('three','first',0)).status,403)
 assert.equal((await post('three','second',0,defaults(),'https://example.test')).status,403)
 assert.equal((await post('three','second',0,{})).status,400)
 console.log('Anonymous requests, mismatched account, cross-origin changes and invalid data rejected')
 const phone=await client('phone',true)
 await phone.screenshot({path:'build/signin.png'})
 await click(phone,'UPI')
 await save(phone,22)
 await click(phone,'Sign in')
 assert.equal(await phone.getByText('Continue with ChatGPT').getAttribute('href'),'/signin-with-chatgpt?return_to=%2F')
 await phone.screenshot({path:'build/account.png'})
 sessions.set('session=phone','first')
 await phone.reload()
 await phone.getByText('Import 1 local entry').waitFor()
 assert.equal(sqlite.prepare('SELECT count(*) AS n FROM ledgers').get().n,0)
 await click(phone,'Import 1 local entry')
 await ready(phone)
 await amount(phone,22)
 assert.equal((await post('two','first',0)).status,409)
 const laptop=await client('one')
 await amount(laptop,22)
 assert.match(await laptop.locator('.recent .desc').innerText(),/UPI/)
 const other=await client('three')
 await amount(other,0)
 await save(other,88);await ready(other)
 await phone.context().setOffline(true)
 await save(phone,30)
 await phone.getByText('Pending',{exact:true}).waitFor()
 await save(laptop,15);await ready(laptop)
 await phone.context().setOffline(false)
 await focus(phone);await ready(phone)
 await amount(phone,67)
 await focus(laptop);await amount(laptop,67)
 await laptop.locator('.recent .rows button').first().click()
 await click(laptop,'Delete entry')
 await click(laptop,'Delete')
 await ready(laptop)
 await focus(phone)
 await phone.waitForFunction(()=>document.querySelectorAll('.recent .rows button').length===2)
 await click(laptop,'Set budget')
 await laptop.locator('[aria-label="Monthly limit"]').fill('350')
 await click(laptop,'Save budget');await ready(laptop)
 await focus(phone);await phone.locator('.budget').waitFor()
 await phone.screenshot({path:'build/cloud-phone.png'})
 await click(phone,'Synced')
 await phone.screenshot({path:'build/cloud-account.png'})
 assert.equal(await phone.getByText('Sign out',{exact:true}).getAttribute('href'),'/signout-with-chatgpt?return_to=%2F')
 await click(phone,'Close')
 await focus(other);await amount(other,88)
 const previous=(session,who)=>fetch(endpoint+'?previous=1',{headers:{cookie:'session='+session,'X-Pocketday-Account':who}})
 assert.equal((await previous('three','first')).status,403)
 assert.equal((await (await previous('three','second')).json()).data,null)
 const prior=(await (await previous('one','first')).json()).data
 assert.equal(prior.entries.length,2)
 assert.equal(prior.budget,0)
 assert.equal(prior.history[0].kind,'delete')
 console.log('Automatic backup is scoped to the same account and contains the previous version')
 sessions.delete('session=one')
 await focus(laptop)
 await laptop.getByRole('button',{name:'Sign in'}).waitFor()
 await amount(laptop,0)
 assert.equal(await laptop.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('pocketday.outbox.')).length),0)
 assert.deepEqual(errors,[])
 console.log('Explicit import, shared ledger, independent account, queued writes, delete, budget and session expiry passed')
 const base={...defaults(),entries:[{id:'id',day:'2025-04-04',category:'c0',amount:12,note:''}]}
 const change={...base,entries:[{...base.entries[0],amount:25}]}
 assert.equal(reconcile(base,defaults(),change).conflicts,1)
 assert.equal(reconcile(base,defaults(),change,true).result.entries.length,0)
 assert.equal(reconcile(base,defaults(),change,false).result.entries[0].amount,25)
 console.log('Conflicting edits require review')
} catch(e){
 for(const context of browser.contexts())for(const p of context.pages())console.log((await p.locator('body').innerText()).slice(-450))
 console.log(errors)
 throw e
} finally {await browser.close();server.close();sqlite.close()}
