import React,{useState as state,useEffect as effect,useRef as ref} from 'react'
import {createRoot} from 'react-dom/client'
import {ScanLine, Banknote, CreditCard, LayoutGrid, History, ChartNoAxesColumn, Settings, CalendarDays, Check, Plus, ArrowRight, ChevronRight, ChevronLeft, ChevronDown, Pencil, Delete, X, Search, FileDown, Trash2, ArrowUp, ArrowDown, Minimize2, Maximize2, LockKeyhole, ArchiveRestore, Repeat2, Wallet, Tags, Download, Upload, StickyNote, RotateCcw, CircleAlert} from 'lucide-react'
import {methods,methodLabel,defaults,uid,iso,date,shift,fmt,daysBetween,cycle,endOf,inRange,sum,money,number,checkData,csv,colors,currencies,periodLabel,desktop} from './model'
import {Landscape,Receipt} from './art'
import logo from './logo.svg'
import {BudgetForm,Recurring,Recovery} from './manage'
import {changeEntry,schedule,limits} from './ledger'
import {Pin,hasPin} from './lock'
import {anchor,mergeBackup,readAmount} from './model'
import {Sync,cloudEnabled,readGuest} from './sync'
import {Account,AccountButton} from './account'
const hosted=!desktop&&['http:','https:'].includes(location.protocol)
let promptEvent
if(hosted){
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e})
 window.addEventListener('appinstalled',()=>{promptEvent=null;window.dispatchEvent(new Event('installed'))})
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{})
}
function Install(){
 const [installed,finish]=state(()=>window.navigator.standalone||matchMedia('(display-mode: standalone)').matches)
 const [help,show]=state(false)
 effect(()=>{const f=()=>finish(true);window.addEventListener('installed',f);return ()=>window.removeEventListener('installed',f)},[])
 if(installed)return null
 return <><button aria-label="Install" title="Install" className="install" onClick={async()=>{
  if(promptEvent){
   const prompt=promptEvent
   promptEvent=null
   try{await prompt.prompt();if((await prompt.userChoice).outcome==='accepted')return}catch{}
  }
  show(true)
 }}><Download size={15}/>Install</button>
 {help&&<Modal title="Install Pocketday" close={()=>show(false)}>
  <div className="install-help">
   <h3>iPhone</h3><p>Open this page in Safari. Tap Share, then Add to Home Screen. Turn on Open as Web App and tap Add.</p>
   <h3>Android</h3><p>Open in Chrome. In the ⋮ menu, choose Install and create shortcut or Add to Home screen, then Install.</p>
   <h3>Laptop</h3><p>Use the install icon in the address bar of Chrome or Edge.</p>
   <p>Open the new icon and sign in with the same ChatGPT account on each device to sync your expenses.</p>
   <button className="primary" onClick={()=>show(false)}>Got it</button>
  </div></Modal>}</>
}
const today=()=>iso(new Date())
const names={home:'Overview',history:'History',insights:'Insights'}
function download(name,text,type='application/json'){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([text],{type}))
 a.download=name
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
const backup=d=>download('Pocketday-'+today()+'.json',JSON.stringify(d,null,2))
function IconButton({label,children,...props}){
 return <button type="button" className="icon" title={label} aria-label={label} {...props}>{children}</button>
}
function Modal({title,close,children,big=false}){
 const d=ref()
 effect(()=>{const el=d.current;el.showModal();return ()=>el.close()},[])
 return <dialog aria-label={title} ref={d} onCancel={e=>{e.preventDefault(); close()}} onClick={e=>{if(e.target===d.current) close()}} className={big?'big':''}>
  <section className="dialog-content"><div className="row"><h2>{title}</h2><IconButton label="Close" onClick={close}><X/></IconButton></div>{children}</section>
 </dialog>
}
function currentLabel(day,now){
 return day===now?'Today':day===shift(now,-1)?'Yesterday':fmt(day,{day:'numeric',month:'short',year:'numeric'})
}
const quickMethods={upi:ScanLine,cash:Banknote,card:CreditCard}
function PaymentPicker({method,setMethod}){
 const extra=method&&!Object.hasOwn(quickMethods,method)
 return <div className="payments" role="group" aria-label="Payment method">
  {Object.entries(quickMethods).map(([key,Icon])=><button key={key} aria-pressed={method===key} onClick={()=>setMethod(method===key?'':key)}><Icon size={16}/>{methods[key]}</button>)}
  <label className={extra?'selected':''}>{extra?(method==='bank'?'Bank':methods[method]):'More'}<ChevronDown size={14}/>
   <select aria-label="More payment methods" value={extra?method:''} onChange={e=>setMethod(e.target.value)}>
    {Object.entries(methods).filter(([key])=>!Object.hasOwn(quickMethods,key)).map(([key,name])=><option key={key} value={key}>{name}</option>)}
   </select>
  </label>
 </div>
}
function Entry({data,now,edit,save,manage,remove,active}){
 const [credit,setCredit]=state(edit?.amount<0),[raw,setRaw]=state(edit?String(Math.abs(edit.amount)/100):'')
 const [method,setMethod]=state(edit?.method||'')
 const [category,setCategory]=state(edit?.category||data.categories[0].id), [picked,pick]=state(edit?.day||''), [note,setNote]=state(edit?.note||'')
 const [error,setError]=state(''),picker=ref(),input=ref()
 const checked=readAmount(raw,data.currency)
 const warning=(raw!==''&&checked.error)||error
 const messageId=edit?'edit-error':'entry-error'
 const [duplicate,confirm]=state('')
 const cat=data.categories.find(c=>c.id===category)||data.categories[0]
 const day=picked||now
 const yday=shift(now,-1)
 function change(value){
   setRaw(value)
   setError('')
   confirm('')
 }
 function key(k){
   if(k==='Backspace')change(raw.slice(0,-1))
   else if(k==='Delete')change('')
   else change(raw+k)
 }
 effect(()=>{confirm('')},[day,cat.id,credit,note,method])
 function submit(approved=false){
   const parsed=readAmount(input.current.value,data.currency)
   if(parsed.error||input.current.value!==raw){setError(parsed.error||'Check the amount and try again.');input.current.focus();return}
   if(day>today()||day<'1900-01-01'){setError('Choose today or an earlier date.');return}
   const amount=parsed.amount*(credit?-1:1)
   const signature=JSON.stringify([day,amount,cat.id,method,note.trim().toLowerCase()])
   if(!edit&&data.entries.some(e=>e.amount===amount&&e.day===day&&e.category===cat.id&&(e.method||'')===method&&e.note.toLowerCase()===note.trim().toLowerCase())&&(!approved||duplicate!==signature)){
    confirm(signature);return
   }
   if(save({id:edit?.id||uid(),category:cat.id,amount,day,note:note.trim(),...(method?{method}:{})})){
    confirm('')
    setRaw('');setNote('');setMethod('');setCredit(false);pick('');setError('');document.activeElement.blur()
   }
 }
 effect(()=>{
   if(!active)return
   function handler(e){
    if(!edit&&document.querySelector('dialog[open]'))return
    if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing||e.defaultPrevented)return
    if(e.key==='Enter'&& !e.repeat && !e.target.closest('button,select,input[type=date]')){
      e.preventDefault();submit();return
    }
    if(e.target.closest('input,textarea,select,[contenteditable]'))return
    if(/^[a-z0-9.,+-]$/i.test(e.key)||['Delete','Backspace'].includes(e.key)){e.preventDefault();document.activeElement.blur();key(e.key)}
   }
   window.addEventListener('keydown',handler);return ()=>window.removeEventListener('keydown',handler)
 })
 const symbol=currencies[data.currency]
 return <section className={'entry '+(edit?'':'panel')}>
  <div className="row entry-title"><h2>{edit?'Amount':'New entry'}</h2>
   <div className="switch">{['Expense','Credit'].map((label,i)=><button key={i} aria-pressed={credit===!!i} onClick={()=>setCredit(!!i)}>{label}</button>)}</div>
  </div>
  <div className={'amount '+(credit?'green':'')} onClick={()=>input.current.focus()} style={{'--digits':Math.min(18,Math.max(raw.length+symbol.length,7))}}>
   <span>{credit?'+ ':''}{symbol}</span>
   <input ref={input} aria-label="Amount" aria-invalid={!!warning} aria-describedby={warning?messageId:undefined} autoComplete="off" inputMode="decimal" value={raw} onChange={e=>change(e.target.value)} placeholder="0" style={{width:(Math.min(17,Math.max(1,raw.length))+.15)+'ch'}}/>
  </div>
  {warning?<div role="alert" id={messageId} className="validation">{warning}</div>:credit?<div className="validation green">Credits reduce your spending</div>:null}
  <div className="dates">
   <button aria-pressed={day===now} onClick={()=>pick('')}>Today</button>
   <button aria-pressed={day===yday} onClick={()=>pick(yday)}>Yesterday</button>
   <button aria-pressed={day!==now&&day!==yday} onClick={()=>{try{picker.current.showPicker()}catch{picker.current.focus();picker.current.click()}}}><CalendarDays size={15}/>{day===now||day===yday?'Pick date':currentLabel(day,now)}</button>
   <input ref={picker} type="date" tabIndex="-1" aria-label="Entry date" required min="1900-01-01" max={now} value={day} onChange={e=>pick(e.target.value)}/>
  </div>
  <div className="row cat-title"><h3>Category</h3>{!edit&&<button className="link" onClick={manage}><Pencil size={14}/>Edit</button>}</div>
  <div className="categories">{data.categories.map(c=><button key={c.id} title={c.name} aria-pressed={cat.id===c.id} onClick={e=>{setCategory(c.id);if(e.detail)e.currentTarget.blur()}}>
   <span className="emoji">{c.icon}</span><span className="cat-name">{c.name}</span>{cat.id===c.id&&<i><Check strokeWidth={3.5} size={10}/></i>}
  </button>)}</div>
  <PaymentPicker {...{method,setMethod}}/>
  <label className="note"><StickyNote/><input aria-label="Note" maxLength={250} placeholder="Add a note (optional)" value={note} onChange={e=>setNote(e.target.value)}/></label>
  <div className="keys">{[1,2,3,4,5,6,7,8,9,'.',0,'Backspace'].map(k=><button key={k} onMouseDown={e=>e.preventDefault()} aria-label={String(k)} onClick={()=>{key(k);document.activeElement.blur()}}>{k==='Backspace'?<Delete size={22}/>:k}</button>)}</div>
  <div className="save-row">{edit&&<IconButton label="Delete entry" onClick={remove}><Trash2/></IconButton>}
  {duplicate?<div className="duplicate"><b>Matching entry already saved</b><button className="link" onClick={()=>confirm('')}>Cancel</button><button className="secondary" onClick={e=>{if(e.detail<2)submit(true)}}>Save another</button></div>:
   <button className="primary" disabled={!!(raw!==''&&checked.error)} onClick={()=>submit()}><Check size={21} strokeWidth={2.5}/>{edit?'Save changes':credit?'Save credit':'Save expense'}</button>}</div>
 </section>
}
function Month({data,now,openBudget,go}){
 const start=cycle(now,data.payday),total=sum(inRange(data.entries,start,endOf(start,data.payday))),left=data.budget-total
 return <section className="month panel">
  <Landscape/>
  <div className="month-info">
   <button className="period" onClick={go}>{periodLabel(start,data.payday)}<ChevronRight size={16}/></button>
   <div className="spent">{total<0?'Net credit':'Total spent'}</div>
   <div className={'total '+(number(total,data.currency).length>10?'long':'')}>{money(Math.abs(total),data.currency)}</div>
   {!data.budget?<button className="set" onClick={openBudget}><Plus size={16}/>Set budget</button>:
    <button className="budget" onClick={openBudget}><span>{money(Math.abs(left),data.currency)} {left<0?'over':'left'} <Pencil size={13}/></span>
    <span className="track"><i style={{width:Math.max(0,Math.min(100,total/data.budget*100))+'%',background:left<0?'#c54a56':''}}/></span></button>}
  </div>
 </section>
}
function Week({data,now,view}){
 const start=shift(now,-((date(now).getDay()+6)%7))
 const values=Array.from({length:7},(_,i)=>{const day=shift(start,i);return {day,total:sum(data.entries.filter(e=>e.day===day))}})
 const max=Math.max(1,...values.map(v=>Math.abs(v.total)))
 const weekNet=values.reduce((total,v)=>total+v.total,0)
 const [hover,set]=state(null)
 return <section className="week panel">
  <div className="row"><h2>This week</h2><span className="muted">{fmt(start)} – {fmt(values[6].day)}</span></div>
  <div className="row totals"><div className="week-value">{weekNet<0?'Net credit ':''}{money(Math.abs(weekNet),data.currency)}</div><button className="day-value" onClick={()=>view(now)}>Today <b>{money(values.find(v=>v.day===now).total,data.currency)}</b></button></div>
  <div className="bars">{values.map(({day,total})=><button key={day} className={day===now?'today':''} disabled={day>now} aria-label={fmt(day,{weekday:'short'})+' '+fmt(day)+' '+money(total,data.currency)} onClick={()=>view(day)} onMouseEnter={()=>set(day)} onMouseLeave={()=>set(null)} onFocus={()=>set(day)} onBlur={()=>set(null)}>
    <div className="bar"><i className={total<0?'refund':''} style={{height:!total?'4px':'max(6px,'+Math.abs(total)/max*95+'%)',background:!total&&day!==now?'#e7e6ef':''}}/>
    {hover===day&&day<=now&&<div className="tip">{money(total,data.currency)}</div>}</div>
    <span>{fmt(day,{weekday:'short'})}</span>
   </button>)}</div>
 </section>
}
function Rows({items,data,edit,now}){
 const cats=new Map(data.categories.map(c=>[c.id,c]))
 return <div className="rows">{items.map(e=>{
  const c=cats.get(e.category)
  return <button key={e.id} onClick={()=>edit(e)}>
  <span className="emoji" style={{background:c.color+'18'}}>{c.icon}</span>
  <span className="desc"><b>{e.note||c.name}</b><small>{e.method&&methodLabel(e)+' · '}{e.note?c.name+' · ':''}{currentLabel(e.day,now)}</small></span>
  <strong className={e.amount<0?'green':''}>{e.amount<0?'+':''}{money(Math.abs(e.amount),data.currency)}</strong><ChevronRight size={16}/>
  </button>
 })}</div>
}
function Recent({data,now,view,edit}){
 return <section className="recent panel"><div className="row"><h2>Recent entries</h2><button className="link" onClick={()=>view()}>View all <ArrowRight size={16}/></button></div>
 {data.entries.length?<Rows {...{data,now,edit}} items={data.entries.slice(0,3)}/>:<div className="empty"><Receipt/><b>No entries yet</b><p>Your first expense will show up here.</p></div>}</section>
}
function HistoryPage({data,now,edit,filter,setFilter}){
 const [limit,setLimit]=state(40)
 const {from,to,cat,q,kind,method}=filter
 const field=k=>({value:filter[k],onChange:e=>{setFilter({...filter,[k]:e.target.value});setLimit(40)}})
 const start=cycle(now,data.payday)
 const result=inRange(data.entries,from,to).filter(e=>(method==='*'||method===(e.method||''))&&(!cat||cat===e.category)&&(!kind||(kind==='Credit'?e.amount<0:e.amount>0))&&
 (e.note+' '+methodLabel(e)+' '+data.categories.find(c=>c.id===e.category).name+' '+Math.abs(e.amount)/100).toLowerCase().includes(q.trim().toLowerCase()))
 return <section className="panel report">
  <div className="row"><h1>History</h1><button className="secondary" disabled={!result.length} onClick={()=>download('Pocketday-'+(from||'start')+'-to-'+(to||now)+'.csv',csv(result,data),'text/csv;charset=utf-8')}><FileDown/>Export CSV</button></div>
  <div className="filters">
   <label className="note"><Search/><input aria-label="Search" placeholder="Search entries" {...field('q')}/></label>
   <select aria-label="Filter category" {...field('cat')}><option value="">All categories</option>{data.categories.map(c=><option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}</select>
   <select aria-label="Filter type" {...field('kind')}><option value="">All types</option><option>Expense</option><option>Credit</option></select>
   <select className="method-filter" aria-label="Filter payment method" {...field('method')}><option value="*">All methods</option>{Object.entries(methods).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select>
   <label>From<input type="date" {...field('from')} max={to||now}/></label>
   <label>To<input type="date" {...field('to')} min={from} max={now}/></label>
  </div>
  <div className="presets">{[['Today',now],['This month',start],['This year',start.slice(0,4)+'-01-'+String(data.payday).padStart(2,'0')]].map(([label,day])=><button key={label} onClick={()=>setFilter({...filter,from:day,to:now})}>{label}</button>)}<button className="link" onClick={()=>setFilter(clearFilter())}><RotateCcw size={14}/>Reset</button></div>
  {from&&to&&from>to&&<p className="danger">Choose an end date on or after the start date.</p>}
  <div className="row summary"><span>{result.length} {result.length===1?'entry':'entries'}</span><span>{sum(result)<0?'Net credit':'Net spent'} <b>{money(Math.abs(sum(result)),data.currency)}</b></span></div>
  {result.length?<Rows {...{now,edit,data}} items={result.slice(0,limit)}/>:<div className="empty"><Receipt/><b>{data.entries.length?'No matching entries':'No entries yet'}</b><p>{data.entries.length?'Try another date or filter.':'Log an expense to start your history.'}</p></div>}
  {limit<result.length&&<button className="secondary more" onClick={()=>setLimit(limit+40)}>Show more</button>}
 </section>
}
function clearFilter(){return {from:'',to:'',cat:'',kind:'',method:'*',q:''}}

function Insights({data,now,view,openBudget,start,setStart}){
 const [yearly,mode]=state(false)
 const first=yearly?start.slice(0,4)+'-01-'+String(data.payday).padStart(2,'0'):start
 const end=yearly?shift(anchor(first,data.payday,12),-1):endOf(first,data.payday)
 const items=inRange(data.entries,first,end),net=sum(items),cost=sum(items.filter(e=>e.amount>0))
 const currency=data.currency,show=x=>money(x,currency)
 const current=cycle(now,data.payday)
 const elapsed=daysBetween(first,now<end?now:end)+1,days=daysBetween(first,end)+1
 const budget=data.budget*(yearly?12:1)
 const categoryLimits=limits(data,first).slice(data.budget?1:0)
 const groups=yearly?Array.from({length:12},(_,i)=>{
   const a=anchor(first,data.payday,i)
   return {name:fmt(a,{month:'long'}),color:colors[0],items:inRange(items,a,endOf(a,data.payday)),day:a}
 }):data.categories.map(c=>({...c,items:items.filter(e=>e.category===c.id)})).filter(c=>c.items.length).sort((a,b)=>sum(b.items)-sum(a.items))
 const payments=Object.entries(methods).map(([key,name],i)=>{
   const records=items.filter(e=>(e.method||'')===key)
   return {key,name,color:colors[i],amount:sum(records),count:records.length}
 }).filter(g=>g.count).sort((a,b)=>b.amount-a.amount)
 const methodMax=Math.max(1,...payments.map(g=>Math.abs(g.amount)))
 const max=Math.max(1,...groups.map(g=>Math.abs(sum(g.items))))
 const jump=dir=>setStart([current,anchor(first,data.payday,(yearly?12:1)*dir)].sort()[0])
 return <section className="report panel">
  <div className="row"><h1>Insights</h1><div className="switch"><button aria-pressed={!yearly} onClick={()=>mode(false)}>Month</button><button aria-pressed={yearly} onClick={()=>mode(true)}>Year</button></div></div>
  <div className="row pager">
   <IconButton label="Previous period" disabled={first<'1900-02-01'} onClick={()=>jump(-1)}><ChevronLeft/></IconButton>
   <button onClick={()=>setStart(current)} title="Return to current period">{yearly?first.slice(0,4):periodLabel(first,data.payday)}</button>
   <IconButton label="Next period" disabled={end>=now} onClick={()=>jump(1)}><ChevronRight/></IconButton>
  </div>
  {yearly&&data.payday!==1&&<p className="center">{fmt(first)} {first.slice(0,4)} – {fmt(end)} {end.slice(0,4)}</p>}
  <div className="stats">{[[net<0?'Net credit':'Net spent',show(Math.abs(net))],['Expenses',show(cost)],['Credits',show(cost-net)],['Daily average',show(Math.round(net/elapsed))]].map(([k,v])=><div key={k}>{k}<b>{v}</b></div>)}</div>
  <div className="pace">
   <div className="row"><h3>{budget?show(Math.abs(budget-net))+(budget>=net?' left':' over budget'):'No budget set'}</h3><button className="link" onClick={openBudget}>{budget?'Edit':'Set'} budget</button></div>
   {!!budget&&<><span className="track"><i style={{width:Math.min(100,Math.max(0,net/budget*100))+'%',background:net>budget?'#c54a56':''}}/></span><p>{show(net)} of {show(budget)} · {Number((net/budget*100).toFixed(1))}% used</p></>}
   {end>now&&!!items.length&&<p>Projected {yearly?'year':'month'} total at your current daily average <b>{show(Math.round(net/elapsed*days))}</b></p>}
  </div>
  {!yearly&&!!categoryLimits.length&&<div className="limit-summary"><h3>Category budgets</h3>{categoryLimits.map(l=><div key={l.name} className="row"><span>{l.name}</span><b className={l.level?'danger':''}>{show(l.spent)} / {show(l.limit)}</b></div>)}</div>}
  <div className="row"><h2>{yearly?'By month':'By category'}</h2><button className="link" onClick={()=>view(first,end)}>View entries <ArrowRight size={15}/></button></div>
  {!groups.length?<div className="empty"><Receipt/><b>No entries this month</b></div>:
  <div className="groups">{groups.map(g=>{
    const amount=sum(g.items)
    return <button key={g.name} disabled={g.day>now} onClick={()=>{if(yearly){setStart(g.day);mode(false)}else view(first,end,g.id)}}>
    <span>{g.icon} {g.name}</span><span className="track"><i style={{width:Math.abs(amount)/max*100+'%',background:amount<0?'#1a9873':g.color}}/></span>
    <strong className={amount<0?'green':''}>{show(amount)}</strong><ChevronRight size={16}/></button>
  })}</div>}
  {!!payments.length&&<section className="payment-groups"><h2>By payment method</h2>
   {payments.map(({key,name,color,amount,count})=><button key={key} onClick={()=>view(first,end,'',key)}>
    <span>{name}<small>{count} {count===1?'entry':'entries'}</small></span>
    <span className="track"><i style={{width:Math.abs(amount)/methodMax*100+'%',background:amount<0?'#1a9873':color}}/></span>
    <strong className={amount<0?'green':''}>{show(amount)}</strong><ChevronRight size={16}/>
   </button>)}
  </section>}
 </section>
}
function Manage({data,apply}){
 const [cats,set]=state(data.categories),[current,choose]=state(null),[err,error]=state('')
 const move=(i,j)=>{const a=cats.slice();a.splice(j,0,...a.splice(i,1));set(a)}
 const used=current&&(data.entries.some(e=>e.category===current.id)||data.rules?.some(e=>e.category===current.id)||data.history?.some(h=>h.entry.category===current.id))
 if(current){
 const change=p=>{error('');choose({...current,...p})}
 return <form onSubmit={e=>{
    e.preventDefault()
    if(!current.name.trim()||!current.icon.trim())return error('Choose an icon and enter a name.')
    if(cats.some(c=>c.id!==current.id&&c.name.toLowerCase()===current.name.trim().toLowerCase()))return error('That name is already in use.')
    const c={...current,name:current.name.trim(),icon:current.icon.trim(),id:current.id||uid()}
    set(current.id?cats.map(x=>x.id===c.id?c:x):[...cats,c]);choose(null)
 }}>
  <label>Name<input autoFocus placeholder="Category name" value={current.name} maxLength={24} onChange={e=>change({name:e.target.value})}/></label>
  <label>Emoji<input aria-label="Emoji" value={current.icon} maxLength={20} onChange={e=>change({icon:e.target.value})}/></label>
  <div className="icons">{'🍔 🚕 🛍️ 🧾 🛒 💊 🍿 📦 ☕ 🏠 ✈️ 🎁 🐾 🚌 📚 🎮 🎵 👕 💡 🏋️ 🍕 🚗 ⛽ 🌱'.split(' ').map(i=><button type="button" aria-pressed={current.icon===i} key={i} onClick={()=>change({icon:i})}>{i}</button>)}</div>
  <div className="colors">{colors.map(c=><button key={c} type="button" aria-label={'Use color '+c} style={{background:c}} onClick={()=>change({color:c})}>{c===current.color&&<Check size={14}/>}</button>)}</div>
  {err&&<p role="alert" className="danger">{err}</p>}
  <div className="row"><button className="secondary" type="button" onClick={()=>{choose(null);error('')}}>Back</button>
  {current.id&&cats.length>1&&!used&&<button className="danger" type="button" onClick={()=>{set(cats.filter(c=>c.id!==current.id));choose(null)}}>Remove</button>}
  <button className="secondary accent">Done</button></div>
  {used&&<p>Categories used in entries, schedules or history can be renamed but cannot be removed.</p>}
 </form>
 }
 return <><div className="manage">{cats.map((c,i)=><div key={c.id} className="row">
   <button onClick={()=>choose(c)}><span className="emoji" style={{background:c.color+'18'}}>{c.icon}</span><b>{c.name}</b><Pencil size={14}/></button>
   <IconButton label={'Move '+c.name+' up'} disabled={!i} onClick={()=>move(i,i-1)}><ArrowUp/></IconButton>
   <IconButton label={'Move '+c.name+' down'} disabled={i===cats.length-1} onClick={()=>move(i,i+1)}><ArrowDown/></IconButton>
  </div>)}</div>
  {cats.length<60&&<button className="link add" onClick={()=>choose({name:'',icon:'☕',color:colors[cats.length%colors.length]})}><Plus/>Add category</button>}
  <button className="primary" onClick={()=>apply({...data,categories:cats})}>Save categories</button></>
}
function Preferences({data,apply,open,sync,lock}){
 const [unit,pick]=state(data.currency), [pending,set]=state(null),[err,error]=state('')
 const host=desktop&&window.chrome.webview.hostObjects.sync.ledger
 const [hotkey,enable]=state(()=>host&&host.ShortcutEnabled())
 const file=ref()
 if(pending){
 const merge=mergeBackup(data,pending)
 return <><p>This backup contains {pending.entries.length} entries in {pending.currency}.</p>
 {merge.reason?<p>{merge.reason}</p>:<>
  <button className="primary" disabled={!merge.count} onClick={()=>apply(merge.result,'New entries imported')}>Add {merge.count} new {merge.count===1?'entry':'entries'}</button>
  <p>Keep this device’s settings and existing entries. Skip {merge.skipped} duplicates and {merge.conflicts} conflicting edits. Deleted entries in an older backup can reappear.</p>
 </>}
 <button className="link add" onClick={()=>backup(data)}><Download/>Back up current data first</button>
 <p>Replace and restore overwrites all {data.entries.length} existing entries and your settings with the backup.</p>
 <div className="row"><button className="secondary" onClick={()=>set(null)}>Cancel</button><button className="secondary danger" onClick={()=>apply(pending)}>Replace and restore</button></div></>
 }
 return <div className="prefs">
  <label>Currency<select value={unit} onChange={e=>pick(e.target.value)}>{Object.entries(currencies).map(([k,s])=><option key={k} value={k}>{k} ({s})</option>)}</select></label>
  {unit!==data.currency&&<><p>This changes the currency label for all entries and budgets without converting amounts.</p><button className="primary" onClick={()=>apply({...data,currency:unit})}>Use {unit}</button></>}
  {desktop&&<div className="shortcut">
   <label><input type="checkbox" checked={hotkey} onChange={e=>{
    const value=e.target.checked
    if(host.Shortcut(value)){enable(value);error('')}
    else error('Could not enable the shortcut. Another app may already use Ctrl + Alt + E.')
   }}/>Quick entry with Ctrl + Alt + E</label>
   <p>While Pocketday is running, open a small window above your other apps, even from the taskbar.</p>
  </div>}
  <div className="list">
  <button onClick={()=>open('budget')}><Wallet/>Budget and payday<ChevronRight/></button>
  <button onClick={()=>open('categories')}><Tags/>Categories<ChevronRight/></button>
  <button onClick={()=>backup(data)}><Download/>Download backup<ChevronRight/></button>
  <button onClick={()=>file.current.click()}><Upload/>Restore backup<ChevronRight/></button>
  <button onClick={()=>open('recovery')}><ArchiveRestore/>Recovery & edit history<ChevronRight/></button>
  <button onClick={()=>open('recurring')}><Repeat2/>Recurring expenses<ChevronRight/></button>
  <button onClick={()=>open('pin')}><LockKeyhole/>{hasPin()?'Manage PIN':'Set up PIN'}<ChevronRight/></button>
  {hasPin()&&<button onClick={lock}><LockKeyhole/>Lock now<ChevronRight/></button>}
  <input hidden type="file" ref={file} accept=".json,application/json" onChange={async e=>{
    const f=e.target.files[0];if(!f)return
    try{const d=checkData(JSON.parse(await f.text()));if(d.entries.some(x=>x.day>today()))throw Error();set(d)}
    catch{error('Cannot restore this file. Choose a valid Pocketday JSON backup with no future entries.')}
    e.target.value=''
  }}/>
  </div>
  {err&&<p className="danger">{err}</p>}
  {cloudEnabled&&<button className="secondary" onClick={()=>open('account')}>{sync.account?'Manage account and sync':'Sign in and sync'}</button>}
  <h3>{sync.account?'Cloud storage':'Local storage'}</h3>
  <p>{sync.account?'This ledger is synced to your account. Restored backups will also sync.':desktop?'Your entries are saved on this PC in the Pocketday folder under Local AppData.':'Entries are saved on this device. Clearing site data can erase them.'} Keep your JSON backups private.</p>
 </div>
}
const titles={recurring:'Recurring expenses',recovery:'Recovery & edit history',pin:'Device PIN',edit:'Edit entry',delete:'Delete entry?',budget:'Monthly budget',categories:'Categories',prefs:'Settings',account:'Account & sync'}
const compactMode=()=>{if(desktop)window.chrome.webview.hostObjects.sync.ledger.Compact()}
function App({sync,lock}){
 const data=sync.data
 const [,render]=state(0),[now,day]=state(today),[page,setPage]=state('home'),[modal,open]=state(()=>sync.conflict||(sync.account&&!sync.revision&&!sync.dirty&&readGuest()?.entries.length)?'account':''),[item,select]=state(null)
 const [filter,setFilter]=state(clearFilter),[period,setPeriod]=state(''),[toast,tell]=state(null),[err,error]=state(''),[epoch,reset]=state(0)
 const [small,resize]=state(innerWidth<740)
 const current=cycle(now,data.payday)
 const alerts=React.useMemo(()=>limits(data,now).filter(l=>l.level),[data,now])
 effect(()=>{
   if(sync.conflict||sync.data!==data||modal)return
   try{
    const updated=schedule(data,now)
    if(updated!==data)commit(updated,'Recurring expenses recorded')
   }catch(e){error(e.message)}
 },[data,now,modal])
 effect(()=>{
  let previous=data
  sync.change=()=>{
   if(previous!==sync.data){
    previous=sync.data
    tell(null)
    open(m=>['account',''].includes(m)?m:'')
    setPeriod('')
   }
   if(sync.conflict)open('account')
   render(i=>i+1)
  }
  sync.listen()
  return ()=>sync.cancel()
 },[])
 effect(()=>{
  if(!desktop)return
  const quick=e=>{if(e.data==='quick'&&!modal){go('home');document.activeElement.blur()}}
  window.chrome.webview.addEventListener('message',quick)
  return ()=>window.chrome.webview.removeEventListener('message',quick)
 },[modal])
 effect(()=>{
  const refresh=()=>day(today()),size=()=>resize(innerWidth<740)
  const interval=setInterval(refresh,30000)
  window.addEventListener('focus',refresh);window.addEventListener('resize',size)
  return ()=>{clearInterval(interval);window.removeEventListener('focus',refresh);window.removeEventListener('resize',size)}
 },[])
 effect(()=>{if(!toast)return; const timer=setTimeout(()=>tell(null),4200);return ()=>clearTimeout(timer)},[toast])
 const close=()=>open('')
 function commit(d,msg,undo){
  try {sync.save(d)}catch(e){error(/another window|limit reached|Resolve the sync/.test(e.message)?e.message:'Could not save. Check free space and storage permissions. No changes were applied.');return false}
  const crossed=limits(d,now).filter(l=>l.level>0&&l.level>(alerts.find(old=>old.name===l.name)?.level||0))
  const notice=crossed.map(l=>l.name+' budget reached '+l.level+'%').join(' · ')
  close();error('');tell({msg:notice?msg+' · '+notice:msg,undo,after:d});return true
 }
 function apply(d,message){
  if(commit(d,message||(modal==='categories'?'Categories saved':modal==='budget'?'Budget updated':d.entries===data.entries?'Currency updated':'Backup restored'))){
   setPeriod('')
   if(d.entries!==data.entries){reset(epoch+1);setFilter(clearFilter());setPage('home')}
  }
 }
 function save(e){
  const editing=modal==='edit'
  return commit(changeEntry(data,e),editing?'Changes saved':money(Math.abs(e.amount),data.currency)+(e.amount<0?' credit saved':' expense saved'),data)
 }
 const edit=e=>{select(e);open('edit')}
 function go(p){setPage(p);setPeriod('');setFilter(clearFilter());window.scrollTo(0,0)}
 function view(from='',to=from,cat='',method='*'){go('history');setFilter({...clearFilter(),from,to:to>now?now:to,cat,method})}
 const openBudget=()=>open('budget')
 const nav=<nav>{[LayoutGrid,History,ChartNoAxesColumn].map((I,i)=>{
   const p=Object.keys(names)[i]
   return <button key={p} aria-current={page===p?'page':undefined} onClick={()=>go(p)}><I size={18}/>{names[p]}</button>
 })}</nav>
 return <>
 <header><div className="wrap"><button className="brand" onClick={()=>go('home')}><img src={logo} alt=""/>Pocketday</button>
 {nav}
 <div className="tools">{!cloudEnabled&&<span>{fmt(now,{weekday:'short',day:'numeric',month:'short',year:'numeric'})}</span>}
 {hosted&&<Install/>}
 {cloudEnabled&&<AccountButton sync={sync} open={()=>open('account')}/>}
 {desktop&&<IconButton label={small?'Expand window':'Quick entry window'} onClick={()=>{if(!small)go('home');compactMode()}}>{small?<Maximize2/>:<Minimize2/>}</IconButton>}
 <IconButton label="Settings" onClick={()=>open('prefs')}><Settings/></IconButton></div></div></header>
 <main className="wrap">
 <div className="dashboard" hidden={page!=='home'}>
 <Entry key={epoch} {...{data,now,save}} active={!modal&&page==='home'} manage={()=>open('categories')}/>
 <div className={'overview '+(alerts.length?'with-alerts':'')}>
 {alerts.length>0&&<button className="budget-alert" onClick={openBudget} aria-live="polite"><CircleAlert size={17}/>{alerts.map(l=>l.name+' budget '+l.level+'% reached').join(' · ')}</button>}
 <Month {...{data,now,openBudget}} go={()=>go('insights')}/>
 <Week {...{data,now,view}}/>
 <Recent {...{data,now,view,edit}}/>
 </div>
 </div>
 {page==='history'&&<HistoryPage {...{data,now,edit,filter,setFilter}}/>}
 {page==='insights'&&<Insights {...{data,now,view,openBudget}} start={period||current} setStart={setPeriod}/>}
 </main>
 {modal&&<Modal key={modal} title={titles[modal]} close={close} big={modal==='edit'}>
 {modal==='edit'&&<Entry {...{data,now,save}} edit={item} active remove={()=>open('delete')}/>}
 {modal==='delete'&&<><p>Remove this {money(Math.abs(item.amount),data.currency)} {item.amount<0?'credit':'expense'} from {currentLabel(item.day,now)}?</p><div className="row"><button className="secondary" onClick={()=>open('edit')}>Cancel</button><button className="secondary danger" onClick={()=>commit(changeEntry(data,item,true),'Entry deleted',data)}>Delete</button></div></>}
 {modal==='recurring'&&<Recurring {...{data,now,apply}}/>}
 {modal==='recovery'&&<Recovery {...{data,sync,commit,backup}}/>}
 {modal==='pin'&&<Pin done={()=>open('prefs')}/>}
 {modal==='budget'&&<BudgetForm {...{data,apply}}/>}
 {modal==='categories'&&<Manage {...{data,apply}}/>}
 {modal==='prefs'&&<Preferences {...{data,apply,open,sync,lock}}/>}
 {modal==='account'&&<Account {...{sync,apply,close,backup}}/>}
 {err&&<p className="danger" role="alert">{err}</p>}
 </Modal>}
 {!modal&&err&&<div className="toast" role="alert"><CircleAlert/>{err}<IconButton label="Dismiss" onClick={()=>error('')}><X/></IconButton></div>}
 {!modal&&toast&&!err&&toast.after===data&&<div className="toast" role="status"><Check/>{toast.msg}{toast.undo&&<button onClick={()=>commit(toast.undo,'Change undone')}>Undo</button>}</div>}
 </>
}
const root=createRoot(document.getElementById('root'))
let generation=0
function lock(){
 generation++
 root.render(<main className="connecting"><section className="panel"><Pin unlock done={start}/></section></main>)
}
async function start(){
 const instance=++generation
 const sync=new Sync(()=>{},locked=>{
  if(locked){
   root.render(<main className="connecting"><h2>Signed out in another window</h2><button className="secondary" onClick={()=>location.reload()}>Reopen Pocketday</button></main>)
  }else{document.body.style.visibility='hidden';location.reload()}
 })
 try{
  if(cloudEnabled)root.render(<main className="connecting"><img width="46" src={logo} alt=""/>Opening Pocketday…</main>)
  await sync.start()
  if(instance===generation)root.render(<App sync={sync} lock={lock}/>)
 }catch{
  if(instance!==generation)return
  root.render(<main className="panel report"><h1>Couldn’t open your data</h1><p>Nothing has been overwritten. Check your connection and allow storage. Cloud accounts need a connection to verify your identity when reopening.</p><button className="secondary" onClick={()=>location.reload()}>Retry</button></main>)
 }
}
window.addEventListener('pageshow',event=>{if(event.persisted&&cloudEnabled)location.reload()})
window.addEventListener('pagehide',()=>{if(cloudEnabled)document.body.style.visibility='hidden'})
let hiddenAt=0,timer
document.addEventListener('visibilitychange',()=>{
 clearTimeout(timer)
 if(document.hidden){
  hiddenAt=Date.now()
  if(hasPin())timer=setTimeout(lock,60000)
 }else if(hiddenAt&&Date.now()-hiddenAt>=60000&&hasPin())lock()
})
window.addEventListener('storage',e=>{if(e.key==='pocketday.lock.v1'&&e.newValue&&!e.oldValue)lock()})
try{if(hasPin())lock();else start()}catch{start()}
