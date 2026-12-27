import React,{useState} from 'react'
import {Cloud,CloudOff,CloudCheck,CloudAlert,LogIn,RefreshCw} from 'lucide-react'
import {desktop,mergeBackup,defaults} from './model.js'
import {readGuest,leaving} from './sync.js'
import {reconcile,same} from './reconcile.js'

const paths={login:'/signin-with-chatgpt?return_to=%2F',logout:'/signout-with-chatgpt?return_to=%2F'}
function auth(action,sync,e){
 if(sync?.dirty){e.preventDefault();return}
 if(desktop){
  e.preventDefault()
  window.chrome.webview.hostObjects.sync.ledger.Auth(action==='logout')
 }else if(action==='logout'){
  sync.cancel()
  leaving()
 }
}
export function AccountButton({sync,open}){
 const label=sync.account?sync.status:'Sign in'
 const Icon=!sync.account?LogIn:sync.conflict?CloudAlert:sync.status==='Synced'?CloudCheck:sync.status==='Offline'?CloudOff:Cloud
 return <button className={'account-btn '+(sync.conflict||sync.status==='Pending'?'warn':'')} onClick={open} aria-label={label} title={label}><Icon size={17}/><b>{label}</b></button>
}
export function Account({sync,apply,backup,close}){
 const [guest]=useState(readGuest)
 const [err,error]=useState('')
 if(!sync.account)return <div className="account-body">
   <div className="cloud-card"><Cloud size={28}/><h2>One ledger on every device</h2>
    <p>Sign in with the same ChatGPT account on your phone and laptop. New expenses, refunds, categories and budgets will sync automatically.</p></div>
   <p>Device-only entries stay here unless you choose to import them after signing in. Each account has its own cloud ledger.</p>
   <a href={paths.login} target="_top" className="primary" onClick={e=>auth('login',sync,e)}>Continue with ChatGPT</a>
   <button className="link" onClick={close}>Keep using this device only</button>
  </div>
 const hasGuest=guest&&!same(guest,defaults())
 const merge=hasGuest&&(sync.revision===0&&!sync.dirty?{result:guest,count:guest.entries.length}:mergeBackup(sync.data,guest))
 const manual=sync.conflict&&!reconcile(sync.base,sync.data,sync.conflict.data).result
 function resolve(keep){
  try{sync.resolve(keep);close()}catch{error('Could not apply this choice. Download your data and reload.')}
 }
 return <div className="account-body">
  <div className="cloud-card"><h3>{sync.email}</h3><div><Cloud size={17}/> {sync.status}</div>
  <p>{sync.conflict?'Two devices changed the same information.':sync.dirty?'Changes are waiting on this device. Keep Pocketday open and reconnect to finish saving.':sync.status==='Offline'?'Reconnect to check for new entries.':'Automatic sync is on. Open Pocketday on another device with this account to see the same ledger.'}</p></div>
  {sync.conflict?<><p>{manual?'Category changes cannot be combined safely. Choose one full ledger.':'Choose which version to use for conflicting changes. Independent edits will be combined.'}</p>
   <button className="link" onClick={()=>backup(sync.data)}>Download this device’s version</button>
   <button className="link" onClick={()=>backup(sync.conflict.data)}>Download cloud version</button>
   <button className="secondary" onClick={()=>resolve(true)}>Keep this device’s {manual?'ledger':'edits'}</button>
   <button className="secondary" onClick={()=>resolve(false)}>Keep cloud {manual?'ledger':'edits'}</button></>:
  <><button className="secondary" onClick={()=>sync.sync()}><RefreshCw size={16}/>Sync now</button>
  {hasGuest&&<><h3>Device-only ledger</h3>
  <p>{merge.reason||'Import adds new entries without deleting the original local copy. Anyone using this device profile can still see that copy when signed out.'}</p>
  {merge.result&&(merge.count||sync.revision===0&&!sync.dirty?<button className="secondary accent" onClick={()=>apply(merge.result,'Import queued')}>{merge.count?'Import '+merge.count+' local '+(merge.count===1?'entry':'entries'):'Import local settings'}</button>:<p>No new entries to import.</p>)}</>}
  {!sync.dirty?<a className="signout" target="_top" href={paths.logout} onClick={e=>auth('logout',sync,e)}>Sign out</a>:<button className="link" onClick={()=>backup(sync.data)}>Download pending changes</button>}</>}
  {err&&<p role="alert" className="danger">{err}</p>}
 </div>
}
