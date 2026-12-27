import React,{useState} from 'react'
import {LockKeyhole} from 'lucide-react'
const key='pocketday.lock.v1'
export function hasPin(){return !!localStorage.getItem(key)}
async function verifier(pin,salt){
 const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits'])
 const derived=await crypto.subtle.deriveBits({name:'PBKDF2',salt:new Uint8Array(salt),iterations:600000,hash:'SHA-256'},material,256)
 return btoa(String.fromCharCode(...new Uint8Array(derived)))
}
export function Pin({unlock,done}){
 const [pin,set]=useState(''),[repeat,again]=useState(''),[error,warn]=useState(''),[busy,wait]=useState(false)
 const enabled=hasPin()
 async function submit(e){
  e.preventDefault()
  if(busy)return
  if(!/^\d{6}$/.test(pin))return warn('Enter six digits.')
  wait(true)
  try{
   if(!enabled){
    if(unlock){done();return}
    if(pin!==repeat)return warn('The PINs do not match.')
    const salt=Array.from(crypto.getRandomValues(new Uint8Array(16)))
    localStorage.setItem(key,JSON.stringify({salt,hash:await verifier(pin,salt)}))
   }else{
    const record=JSON.parse(localStorage.getItem(key))
    if(record.next>Date.now())return warn('Try again in '+Math.ceil((record.next-Date.now())/1000)+' seconds.')
    if(await verifier(pin,record.salt)!==record.hash){
     record.misses=(record.misses||0)+1
     record.next=Date.now()+Math.min(60000,record.misses>=5?30000:1000)
     localStorage.setItem(key,JSON.stringify(record))
     set('');return warn('Incorrect PIN. Please try again.')
    }
    if(unlock)localStorage.setItem(key,JSON.stringify({hash:record.hash,salt:record.salt}))
    else localStorage.removeItem(key)
   }
   done()
  }catch{warn('Cannot access PIN storage on this device.')}
  finally{wait(false)}
 }
 return <form className="pin-form" onSubmit={submit}>
  {unlock?<><LockKeyhole/><h1>Pocketday is locked</h1></>:<p>{enabled?'Enter your PIN to turn off this device lock.':'Locks on launch and after one minute in the background. This PIN hides the interface only. It does not encrypt local files or exports. Back up your data first. A forgotten PIN cannot be recovered.'}</p>}
  <label>{enabled?'Device PIN':'New six-digit PIN'}<input type="password" inputMode="numeric" autoFocus autoComplete="off" value={pin} maxLength={6} onChange={e=>{set(e.target.value);warn('')}}/></label>
  {!enabled&&<label>Confirm PIN<input type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={repeat} onChange={e=>again(e.target.value)}/></label>}
  {error&&<p role="alert" className="danger">{error}</p>}
  <button className="primary" disabled={busy}>{unlock?'Unlock':enabled?'Turn off PIN':'Enable PIN'}</button>
 </form>
}
