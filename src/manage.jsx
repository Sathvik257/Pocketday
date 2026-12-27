import React,{useState} from 'react'
import {methods,methodLabel,money,fmt,readAmount,uid} from './model.js'
import {changeEntry,schedule} from './ledger.js'
export function AmountField({label,value,onChange,currency,optional=false}){
 const id=React.useId()
 const issue=value!==''?readAmount(value,currency).error:''
 return <label>{label}<input aria-label={label} inputMode="decimal" autoComplete="off" required={!optional} value={value} placeholder={optional?'No limit':'0.00'} onChange={e=>onChange(e.target.value)} aria-invalid={!!issue} aria-describedby={issue?id:undefined}/>
 {issue&&<small id={id} role="alert" className="danger">{issue}</small>}</label>
}
export function BudgetForm({data,apply}){
 const [day,pick]=useState(data.payday)
 const [amount,set]=useState(data.budget?String(data.budget/100):'')
 const [limits,update]=useState(data.categories.map(c=>c.limit?String(c.limit/100):''))
 const valid=[amount,...limits].every(v=>v===''||!readAmount(v,data.currency).error)
 const value=v=>readAmount(v,data.currency).amount
 return <form onSubmit={e=>{
  e.preventDefault()
  if(valid)apply({...data,budget:value(amount),payday:day,categories:data.categories.map((c,i)=>({...c,limit:value(limits[i])}))})
 }}>
 <AmountField label="Monthly limit" value={amount} onChange={set} currency={data.currency} optional/>
 <label>Start each month on<select value={day} onChange={e=>pick(+e.target.value)}>{Array.from({length:31},(_,i)=><option key={i} value={i+1}>{i===30?'Last day of the month':'Day '+(i+1)}</option>)}</select></label>
 {day>=29&&<p>In shorter months, the cycle starts on the last available day.</p>}
 <details><summary>Category limits ({data.currency})</summary><div className="limits-form">
 {data.categories.map((c,i)=><AmountField key={c.id} label={c.name+' limit'} currency={data.currency} optional value={limits[i]} onChange={text=>update(limits.map((v,j)=>i===j?text:v))}/>)}
 </div></details>
 <p>Limits apply every month. Leave a field blank to disable that limit. In-app alerts start at 80%, 90% and 100% of net spending.</p>
 <button className="primary" disabled={!valid}>Save budget</button>
 </form>
}
export function Recurring({data,now,apply}){
 const rules=data.rules||[]
 const [raw,set]=useState(''),[every,frequency]=useState('monthly'),[category,choose]=useState(data.categories[0].id)
 const [start,pick]=useState(now),[note,describe]=useState(''),[stop,ask]=useState('')
 const {amount,error}=readAmount(raw,data.currency)
 const [method,setMethod]=useState('')
 const duplicate=rules.some(r=>(r.method||'')===method&&r.category===category&&r.amount===amount&&r.every===every&&(r.next===start||r.start===start)&&r.note.toLowerCase()===note.trim().toLowerCase())
 function save(e){
  e.preventDefault()
  if(error||!start||start<now||duplicate)return
  const rule={id:uid(),amount,category,every,start,next:start,note:note.trim(),...(method?{method}:{})}
  apply(schedule({...data,rules:[...rules,rule]},now),'Recurring expense saved')
 }
 return <div className="stack">
  {rules.map(r=><div className="record" key={r.id}><b>{r.note||data.categories.find(c=>c.id===r.category).name} · {money(r.amount,data.currency)}</b>
    <p>{r.every} · {methodLabel(r)} · Next {r.next}</p>
    {stop===r.id?<div className="row"><button className="link" onClick={()=>ask('')}>Cancel</button>
    <button className="danger" onClick={()=>apply({...data,rules:rules.filter(x=>x.id!==r.id)},'Future entries stopped')}>Stop future entries</button></div>:<button className="link" onClick={()=>ask(r.id)}>Stop repeating</button>}</div>)}
  {rules.length<100&&<form onSubmit={save}>
   <h3>Schedule an expense</h3>
   <p>Records a purchase on each due date when Pocketday opens. Missed dates catch up automatically. No payments are made.</p>
   <label>Name<input required maxLength={120} placeholder="e.g. Internet plan" value={note} onChange={e=>describe(e.target.value)}/></label>
   <AmountField label="Recurring amount" currency={data.currency} value={raw} onChange={set}/>
   <label>Payment method<select aria-label="Recurring payment method" value={method} onChange={e=>setMethod(e.target.value)}>{Object.entries(methods).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
   <label>Category<select value={category} onChange={e=>choose(e.target.value)}>{data.categories.map(c=><option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}</select></label>
   <div className="limits-form"><label>First date<input type="date" required min={now} max="9998-12-31" value={start} onChange={e=>pick(e.target.value)}/></label>
   <label>Frequency<select value={every} onChange={e=>frequency(e.target.value)}>{['daily','weekly','monthly','yearly'].map(t=><option key={t} value={t}>{t}</option>)}</select></label></div>
   {duplicate&&<p className="danger">That expense is already scheduled.</p>}
   <button className="primary" disabled={!!error||duplicate||!note.trim()}>Schedule expense</button>
  </form>}
 </div>
}
export function Recovery({data,sync,commit,backup}){
 const [tab,select]=useState('delete'),[prior,set]=useState(),[err,error]=useState(''),[chosen,ask]=useState('')
 const live=new Map(data.entries.map(e=>[e.id,e]))
 const seen=new Set()
 const records=(data.history||[]).filter(h=>{
  if(h.kind!==tab)return false
  if(tab==='delete'&&(seen.has(h.entry.id)||live.has(h.entry.id)))return false
  seen.add(h.entry.id)
  return true
 })
 async function previous(){
  select('backup');error('')
  try{set(await sync.previous())}catch(e){error(e.message)}
 }
 return <div className="stack">
  <div className="switch recovery-tabs">{[['delete','Deleted'],['edit','Edit history'],['backup','Backup']].map(([v,label])=><button key={v} aria-pressed={tab===v} onClick={()=>{ask('');v==='backup'?previous():select(v)}}>{label}</button>)}</div>
  {tab==='backup'?<>
   <p>The previous saved ledger is kept automatically {sync.account?'in this account':'on this device'}. Each save replaces that backup.</p>
   {err?<p role="alert" className="danger">{err}</p>:prior===undefined?<p>Checking…</p>:prior===null?<p>No previous save yet.</p>:<>
    <h3>{prior.entries.length} entries · {prior.currency}</h3>
    <button className="link" onClick={()=>backup(prior)}>Download previous save</button>
    <button className="link" onClick={()=>backup(data)}>Download current ledger</button>
    {chosen==='backup'?<><p>Replace the current entries, history, budgets and schedules? This also applies to synced devices.</p>
    <button className="secondary danger" onClick={()=>commit(prior,'Previous save restored',data)}>Confirm replacement</button></>:<button className="secondary" onClick={()=>ask('backup')}>Restore previous save</button>}
   </>}
  </>:<>
   <p>The most recent 100 edits and deletions are retained together. Restoring a version keeps the same transaction ID.</p>
   {!records.length&&<h3>{tab==='delete'?'No deleted entries':'No previous edits'}</h3>}
   {records.map(h=>{
    const e=h.entry,current=live.get(e.id)
    return <div className="record" key={h.id}>
     <b>{e.note||data.categories.find(c=>c.id===e.category).name} · {money(e.amount,data.currency)}</b>
     <p>{e.day} · {methodLabel(e)} · {data.categories.find(c=>c.id===e.category).name} · {h.kind==='edit'?'Edited':'Deleted'} {new Date(h.at).toLocaleString()}</p>
     {chosen===h.id?<><p>{current?'Replace the current entry of '+money(current.amount,data.currency)+'?':'Return this entry to your ledger?'}</p>
      <div className="row"><button className="link" onClick={()=>ask('')}>Cancel</button><button className="secondary" onClick={()=>commit(changeEntry(data,e),'Entry restored',data)}>Confirm restore</button></div></>:<button className="link" onClick={()=>ask(h.id)}>Restore</button>}
    </div>
   })}
  </>}
 </div>
}
