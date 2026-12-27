import {checkData,store,loadData,guestPrevious} from './model.js'
import {reconcile,same,maxBytes} from './reconcile.js'

const endpoint='/api/ledger'
const marker='pocketday.account-active'
const keyFor=id=>'pocketday.outbox.'+id
const statusError=code=>Object.assign(Error('Sync request failed'),{code})
async function request(account,revision,data){
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),12000)
 try{
  const headers={}
  if(account)headers['X-Pocketday-Account']=account
  if(data)headers['Content-Type']='application/json'
  const response=await fetch(endpoint+(account&&!data?'?since='+revision:''),{
    method:data?'POST':'GET',headers,credentials:'same-origin',cache:'no-store',
    signal:controller.signal,redirect:'error',body:data?JSON.stringify({revision,data}):undefined})
  if(!response.ok)throw statusError(response.status)
  const msg=await response.json()
  if(!msg.account||!Number.isSafeInteger(msg.revision)||msg.revision<0)throw statusError(500)
  if(account&&msg.account!==account)throw statusError(403)
  if(msg.data)checkData(msg.data)
  return msg
 }finally{clearTimeout(timer)}
}
export const cloudEnabled=!!document.querySelector('meta[name=pocketday-sync]')
export class Sync {
 constructor(change,reset){
  this.change=change
  this.reset=reset
  this.revision=0
  this.status='Local only'
  this.stopped=false
 }
 async start(){
  if(cloudEnabled){
   try{
    const msg=await request()
    if(!msg.data||!msg.email)throw statusError(500)
    this.account=msg.account
    this.email=msg.email
    this.key=keyFor(msg.account)
    localStorage.setItem(marker,'1')
    this.raw=localStorage.getItem(this.key)
    if(this.raw){
     const saved=JSON.parse(this.raw)
     this.data=checkData(saved.data)
     this.base=checkData(saved.base)
     this.revision=saved.revision
    }else this.data=msg.data
    this.accept(msg)
    return
   }catch(e){
    if(e.code===401)localStorage.removeItem(marker)
    else if(this.account||localStorage.getItem(marker))throw e
    else this.status='Local only'
   }
  }
  this.data=loadData()
 }
 get dirty(){return !!this.raw}
 async previous(){
  if(!this.account)return guestPrevious()
  if(this.dirty)throw Error('Wait until sync finishes before using recovery.')
  const response=await fetch(endpoint+'?previous=1',{headers:{'X-Pocketday-Account':this.account},cache:'no-store',redirect:'error'})
  if(!response.ok)throw Error('Reconnect to retrieve your cloud backup.')
  const prior=await response.json()
  if(prior.account!==this.account)throw Error('Account changed. Reload and try again.')
  return prior.data?checkData(prior.data):null
 }
 announce(status){
  this.status=status
  if(!this.stopped)this.change()
 }
 queue(){
  if(localStorage.getItem(this.key)!==this.raw)throw Error('Your data changed in another window. Reload before making changes.')
  const next=JSON.stringify({base:this.base,revision:this.revision,data:this.data})
  localStorage.setItem(this.key,next)
  this.raw=next
 }
 save(data){
  checkData(data)
  if(!this.account){store(data);this.data=data;return}
  if(this.conflict)throw Error('Resolve the sync conflict in Account first.')
  if(new TextEncoder().encode(JSON.stringify(data)).length>maxBytes)throw Error('Cloud ledger size limit reached. Export a backup before reducing your history.')
  const previous=this.data
  this.data=data
  try{this.queue()}catch(e){this.data=previous;throw e}
  this.announce('Syncing')
  this.sync()
 }
 accept(msg){
  if(this.stopped)return
  if(this.dirty&&this.revision!==msg.revision){
   const combined=reconcile(this.base,this.data,msg.data)
   if(combined.conflicts){
    this.conflict=msg
    this.announce('Review changes')
    return
   }
   this.data=combined.result
  }else if(!this.dirty)this.data=msg.data
  this.base=msg.data
  this.revision=msg.revision
  if(this.dirty)this.queue()
  this.announce(this.dirty?'Syncing':'Synced')
 }
 resolve(keep){
  const incoming=this.conflict
  const choice=reconcile(this.base,this.data,incoming.data,keep)
  const data=choice.result||(keep?this.data:incoming.data)
  if(localStorage.getItem(this.key)!==this.raw)throw Error('Reload this window first.')
  const next=JSON.stringify({base:incoming.data,revision:incoming.revision,data})
  localStorage.setItem(this.key,next)
  Object.assign(this,{raw:next,base:incoming.data,revision:incoming.revision,data,conflict:null})
  this.announce('Syncing')
  this.sync()
 }
 cancel(){
  this.stopped=true
  clearInterval(this.timer)
  window.removeEventListener('focus',this.refresh)
  window.removeEventListener('online',this.refresh)
  window.removeEventListener('storage',this.storage)
  document.removeEventListener('visibilitychange',this.refresh)
 }
 listen(){
  if(!cloudEnabled)return
  this.refresh=()=>{if(!document.hidden)this.sync()}
  this.storage=e=>{
   if(e.key==='pocketday.signout'&&this.account){this.cancel();this.reset(true)}
   else if(e.key===this.key&&!this.dirty)this.sync()
  }
  this.timer=setInterval(this.refresh,this.account?12000:60000)
  window.addEventListener('online',this.refresh)
  window.addEventListener('focus',this.refresh)
  window.addEventListener('storage',this.storage)
  document.addEventListener('visibilitychange',this.refresh)
  if(this.dirty)this.sync()
 }
 async sync(){
  if(this.stopped||this.busy||!cloudEnabled)return
  this.busy=true
  try{
   if(!this.account){
    const msg=await request()
    if(msg.account)this.reset()
    return
   }
   // A read in flight must never replace a newer local save.
   let snapshot=await request(this.account,this.revision)
   if(this.stopped)return
   if(this.raw!==localStorage.getItem(this.key)&&this.dirty){this.reset();return}
   if(snapshot.data)this.accept(snapshot)
   if(this.conflict)return
   for(let n=0;this.dirty&&n<5;n++){
    if(this.raw!==localStorage.getItem(this.key)){this.reset();return}
    const sent=this.data
    this.announce('Syncing')
    try{
     const ack=await request(this.account,this.revision,sent)
     if(this.stopped)return
     if(this.raw!==localStorage.getItem(this.key)){this.reset();return}
     this.revision=ack.revision
     this.base=sent
     if(same(sent,this.data)){
      localStorage.removeItem(this.key)
      this.raw=null
     }else this.queue()
    }catch(e){
     if(e.code!==409)throw e
     snapshot=await request(this.account,-1)
     if(this.stopped)return
     this.accept(snapshot)
     if(this.conflict)return
    }
   }
   this.announce(this.dirty?'Pending':'Synced')
  }catch(e){
   if(this.stopped)return
   if([401,403].includes(e.code)){
    if(this.account){this.cancel();this.reset()}
   }else if(this.account)this.announce(e.code===400||e.code===413?'Check data':this.dirty?'Pending':'Offline')
  }finally{this.busy=false}
 }
}
export function leaving(){
 localStorage.setItem('pocketday.signout',String(Date.now()))
 document.body.style.visibility='hidden'
}
export function readGuest(){
 try{return loadData()}catch{return null}
}
