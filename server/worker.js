import {checkData,defaults} from '../src/model.js'
import {maxBytes} from '../src/reconcile.js'

const json=(data,status=200)=>Response.json(data,{status,headers:{
 'Cache-Control':'private, no-store, max-age=0',
 'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin',
 'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"
}})

// The Sites gateway supplies both of these. This worker must run behind that gateway.
export async function ledger(request,db){
 const owner=request.headers.get('oai-authenticated-user-id')
 const email=request.headers.get('oai-authenticated-user-email')
 if(!owner||!email)return json({error:'Sign in first'},401)
 const url=new URL(request.url)
 const expected=request.headers.get('x-pocketday-account')
 if(expected && expected!==owner)return json({error:'Account changed'},403)
 if(request.method==='GET'){
  if(url.searchParams.has('previous')){
   if(expected!==owner)return json({error:'Account changed'},403)
   const prior=await db.prepare('SELECT payload FROM ledger_backups WHERE owner=?').bind(owner).first()
   return json({account:owner,data:prior?JSON.parse(prior.payload):null})
  }
  const row=await db.prepare('SELECT revision, payload FROM ledgers WHERE owner = ?').bind(owner).first()
  const revision=row?.revision||0
  const same=expected===owner && url.searchParams.get('since')===String(revision)
  return json({account:owner,email,revision,data:same?undefined:row?JSON.parse(row.payload):defaults()})
 }
 if(request.method!=='POST')return json({error:'Method not allowed'},405)
 if(expected!==owner||request.headers.get('origin')!==url.origin||
    request.headers.get('content-type')?.split(';')[0]!=='application/json')return json({error:'Invalid request'},403)
 if(Number(request.headers.get('content-length'))>maxBytes+128)return json({error:'Ledger too large'},413)
 let revision,payload
 try{
  const input=await request.json()
  revision=input.revision
  if(!Number.isSafeInteger(revision)||revision<0)throw Error()
  const data=checkData(input.data)
  payload=JSON.stringify(data)
  if(new TextEncoder().encode(payload).length>maxBytes)return json({error:'Ledger too large'},413)
 }catch{return json({error:'Invalid ledger'},400)}
 // The backup and update share the revision guard and run in one transaction.
 const stmt=revision===0?
  db.prepare('INSERT INTO ledgers (owner,revision,payload) VALUES (?,1,?) ON CONFLICT(owner) DO NOTHING RETURNING revision').bind(owner,payload):
  db.prepare('UPDATE ledgers SET payload=?, revision=revision+1 WHERE owner=? AND revision=? RETURNING revision').bind(payload,owner,revision)
 const saved=revision===0?await stmt.first():(await db.batch([
  db.prepare('INSERT INTO ledger_backups (owner,revision,payload) SELECT owner,revision,payload FROM ledgers WHERE owner=? AND revision=? ON CONFLICT(owner) DO UPDATE SET revision=excluded.revision,payload=excluded.payload').bind(owner,revision),
  stmt
 ]))[1].results[0]
 return saved?json({account:owner,revision:saved.revision}):json({error:'Refresh required'},409)
}
export default {
 async fetch(request,env){
  const path=new URL(request.url).pathname
  if(path==='/api/ledger'){
   try{return await ledger(request,env.DB)}catch{return json({error:'Could not reach storage'},503)}
  }
  if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405})
  const asset=Object.hasOwn(ASSETS,path)?ASSETS[path]:null
  if(!asset)return new Response('Not found',{status:404})
  const headers={'Content-Type':asset.type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin'}
  if(path==='/')headers['Content-Security-Policy']="frame-ancestors 'none'; object-src 'none'; base-uri 'none'"
  return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(asset.body),c=>c.charCodeAt(0)),{headers})
 }
}
