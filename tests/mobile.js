import http from 'node:http'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
const types={webmanifest:'application/manifest+json',png:'image/png',js:'text/javascript',html:'text/html'}
const server=http.createServer((req,res)=>{
 const name=req.url==='/'?'index.html':req.url.slice(1)
 if(!fs.readdirSync('mobile/dist').includes(name))return res.writeHead(404).end()
 res.setHeader('Content-Type',types[name.split('.').at(-1)])
 res.end(fs.readFileSync('mobile/dist/'+name))
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const url='http://127.0.0.1:'+server.address().port+'/'
console.log('Local preview',url)
assert.ok((await fetch(url)).ok)
const browser=await chromium.launch({headless:true,channel:'chrome'})
const errors=[]
try{
const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
const p=await context.newPage()
p.setDefaultTimeout(5500)
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))})
const btn=name=>p.getByRole('button',{name,exact:true})
await p.goto(url)
await p.waitForFunction(()=>navigator.serviceWorker?.controller)
await p.screenshot({path:'build/mobile-app.png'})
const manifest=await (await fetch(url+'manifest.webmanifest')).json()
assert.equal(manifest.display,'standalone')
for(const icon of manifest.icons)assert.ok((await fetch(url+icon.src.slice(1))).ok)
await btn('Install').tap()
if(await p.locator('dialog').count()){
 await p.screenshot({path:'build/mobile-install.png'})
 await btn('Got it').tap()
}
await btn('8').tap()
await btn('Save expense').tap()
await btn('Settings').tap()
const [file]=await Promise.all([p.waitForEvent('download'),btn('Download backup').tap()])
const payload=JSON.parse(fs.readFileSync(await file.path(),'utf8'))
await btn('Close').tap()
await context.setOffline(true)
await p.reload()
assert.equal(await p.locator('.total').innerText(),'₹8.00')
await btn('2').tap()
await btn('Save expense').tap()
payload.entries.push({...payload.entries[0],id:'new-phone',amount:750})
await btn('Settings').tap()
await p.locator('input[type=file]').setInputFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(payload))})
await btn('Add 1 new entry').tap()
await p.reload()
assert.equal(await p.locator('.total').innerText(),'₹17.50')
await btn('Insights').tap()
await p.screenshot({path:'build/mobile-insights.png'})
assert.deepEqual(errors,[])
console.log('Install UI, manifest, service worker, offline reopen, touch input and cross-device merge passed')
}finally{await browser.close();server.close()}
