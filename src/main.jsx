import React,{useState as state,useEffect as effect,useRef as ref} from 'react'
import {createRoot} from 'react-dom/client'
import {LayoutGrid, History, ChartNoAxesColumn, Settings, CalendarDays, Check, Plus, ArrowRight, ChevronRight, ChevronLeft, ChevronDown, Pencil, Delete, X, Search, FileDown, Trash2, ArrowUp, ArrowDown, Minimize2, Maximize2, CloudOff, Wallet, Tags, Download, Upload, StickyNote, RotateCcw, CircleAlert} from 'lucide-react'
import {defaults,uid,iso,date,shift,fmt,daysBetween,cycle,endOf,inRange,sum,parseMoney,money,number,checkData,loadData,store,csv,colors,currencies,periodLabel,desktop} from './model'
import {Landscape,Receipt} from './art'
import logo from './logo.svg'
import {mergeBackup} from './model'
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
 return <dialog ref={d} onCancel={e=>{e.preventDefault(); close()}} onClick={e=>{if(e.target===d.current) close()}} className={big?'big':''}>
  <section className="dialog-content"><div className="row"><h2>{title}</h2><IconButton label="Close" onClick={close}><X/></IconButton></div>{children}</section>
 </dialog>
}
function currentLabel(day,now){
 return day===now?'Today':day===shift(now,-1)?'Yesterday':fmt(day,{day:'numeric',month:'short',year:'numeric'})
}
function Entry({data,now,edit,save,manage,remove,active}){
 const [credit,setCredit]=state(edit?.amount<0),[raw,setRaw]=state(edit?String(Math.abs(edit.amount)/100):'')
 const [category,setCategory]=state(edit?.category||data.categories[0].id), [picked,pick]=state(edit?.day||''), [note,setNote]=state(edit?.note||'')
 const [error,setError]=state(''),picker=ref(),input=ref()
 const cat=data.categories.find(c=>c.id===category)||data.categories[0]
 const day=picked||now
 const yday=shift(now,-1)
 function change(value){
   if(/^\d{0,9}(\.\d{0,2})?$/.test(value)){
     setRaw(value.replace(/^0+(?=\d)/,'').replace(/^\./,'0.'))
     setError('')
   }
 }
 function key(k){
   if(k==='Backspace')change(raw.slice(0,-1))
   else if(k==='Delete')change('')
   else change(raw+k)
 }
 function submit(){
   if(!parseMoney(raw)){setError('Enter an amount above zero.');input.current.focus();return}
   if(day>today()||day<'1900-01-01'){setError('Choose today or an earlier date.');return}
   if(save({id:edit?.id||uid(),category:cat.id,amount:parseMoney(raw)*(credit?-1:1),day,note:note.trim()})){
    setRaw('');setNote('');setCredit(false);pick('');setError('');document.activeElement.blur()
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
    if(/^[0-9.]$/.test(e.key)||['Delete','Backspace'].includes(e.key)){e.preventDefault();document.activeElement.blur();key(e.key)}
   }
   window.addEventListener('keydown',handler);return ()=>window.removeEventListener('keydown',handler)
 })
 const symbol=currencies[data.currency]
 return <section className={'entry '+(edit?'':'panel')}>
  <div className="row entry-title"><h2>{edit?'Amount':'New entry'}</h2>
   <div className="switch">{['Expense','Credit'].map((label,i)=><button key={i} aria-pressed={credit===!!i} onClick={()=>setCredit(!!i)}>{label}</button>)}</div>
  </div>
  <div className={'amount '+(credit?'green':'')} onClick={()=>input.current.focus()} style={{'--digits':Math.max(raw.length+symbol.length,7)}}>
   <span>{credit?'+ ':''}{symbol}</span>
   <input ref={input} aria-label="Amount" autoComplete="off" inputMode="decimal" value={raw} onChange={e=>change(e.target.value.replaceAll(',','').trim())} placeholder="0" style={{width:(Math.max(1,raw.length)-(raw.includes('.')?.5:0)+.13)+'ch'}}/>
  </div>
  {error?<div role="alert" className="validation">{error}</div>:credit?<div className="validation green">Credits reduce your spending</div>:null}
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
  <label className="note"><StickyNote/><input aria-label="Note" maxLength={250} placeholder="Add a note (optional)" value={note} onChange={e=>setNote(e.target.value)}/></label>
  <div className="keys">{[1,2,3,4,5,6,7,8,9,'.',0,'Backspace'].map(k=><button key={k} onMouseDown={e=>e.preventDefault()} aria-label={String(k)} onClick={()=>{key(k);document.activeElement.blur()}}>{k==='Backspace'?<Delete size={22}/>:k}</button>)}</div>
  <div className="save-row">{edit&&<IconButton label="Delete entry" onClick={remove}><Trash2/></IconButton>}
  <button className="primary" onClick={submit}><Check size={21} strokeWidth={2.5}/>{edit?'Save changes':credit?'Save credit':'Save expense'}</button></div>
 </section>
}
function Month({data,now,openBudget,go}){
 const start=cycle(now,data.payday),total=sum(inRange(data.entries,start,endOf(start))),left=data.budget-total
 return <section className="month panel">
  <Landscape/>
  <div className="month-info">
   <button className="period" onClick={go}>{periodLabel(start)}<ChevronRight size={16}/></button>
   <div className="spent">Total spent</div>
   <div className={'total '+(number(total,data.currency).length>10?'long':'')}>{money(total,data.currency)}</div>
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
 const [hover,set]=state(null)
 return <section className="week panel">
  <div className="row"><h2>This week</h2><span className="muted">{fmt(start)} – {fmt(values[6].day)}</span></div>
  <div className="row totals"><div className="week-value">{money(sum(inRange(data.entries,start,values[6].day)),data.currency)}</div><button className="day-value" onClick={()=>view(now)}>Today <b>{money(values.find(v=>v.day===now).total,data.currency)}</b></button></div>
  <div className="bars">{values.map(({day,total})=><button key={day} className={day===now?'today':''} disabled={day>now} aria-label={fmt(day)+' '+money(total,data.currency)} onClick={()=>view(day)} onMouseEnter={()=>set(day)} onMouseLeave={()=>set(null)} onFocus={()=>set(day)} onBlur={()=>set(null)}>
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
  <span className="desc"><b>{e.note||c.name}</b><small>{e.note?c.name+' · ':''}{currentLabel(e.day,now)}</small></span>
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
 const {from,to,cat,q,kind}=filter
 const field=k=>({value:filter[k],onChange:e=>{setFilter({...filter,[k]:e.target.value});setLimit(40)}})
 const start=cycle(now,data.payday)
 const result=inRange(data.entries,from,to).filter(e=>(!cat||cat===e.category)&&(!kind||(kind==='Credit'?e.amount<0:e.amount>0))&&
 (e.note+' '+data.categories.find(c=>c.id===e.category).name+' '+Math.abs(e.amount)/100).toLowerCase().includes(q.trim().toLowerCase()))
 return <section className="panel report">
  <div className="row"><h1>History</h1><button className="secondary" disabled={!result.length} onClick={()=>download('Pocketday-'+(from||'start')+'-to-'+(to||now)+'.csv',csv(result,data),'text/csv;charset=utf-8')}><FileDown/>Export CSV</button></div>
  <div className="filters">
   <label className="note"><Search/><input aria-label="Search" placeholder="Search entries" {...field('q')}/></label>
   <select aria-label="Filter category" {...field('cat')}><option value="">All categories</option>{data.categories.map(c=><option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}</select>
   <select aria-label="Filter type" {...field('kind')}><option value="">All types</option><option>Expense</option><option>Credit</option></select>
   <label>From<input type="date" {...field('from')} max={to||now}/></label>
   <label>To<input type="date" {...field('to')} min={from} max={now}/></label>
  </div>
  <div className="presets">{[['Today',now],['This month',start],['This year',start.slice(0,4)+'-01-'+start.slice(-2)]].map(([label,day])=><button key={label} onClick={()=>setFilter({...filter,from:day,to:now})}>{label}</button>)}<button className="link" onClick={()=>setFilter(clearFilter())}><RotateCcw size={14}/>Reset</button></div>
  {from&&to&&from>to&&<p className="danger">Choose an end date on or after the start date.</p>}
  <div className="row summary"><span>{result.length} {result.length===1?'entry':'entries'}</span><span>Net spent <b>{money(sum(result),data.currency)}</b></span></div>
  {result.length?<Rows {...{now,edit,data}} items={result.slice(0,limit)}/>:<div className="empty"><Receipt/><b>{data.entries.length?'No matching entries':'No entries yet'}</b><p>{data.entries.length?'Try another date or filter.':'Log an expense to start your history.'}</p></div>}
  {limit<result.length&&<button className="secondary more" onClick={()=>setLimit(limit+40)}>Show more</button>}
 </section>
}
function clearFilter(){return {from:'',to:'',cat:'',kind:'',q:''}}

function Insights({data,now,view,openBudget,start,setStart}){
 const [yearly,mode]=state(false)
 const first=yearly?start.slice(0,4)+'-01-'+start.slice(-2):start
 const end=yearly?shift(first,-1,12):endOf(first)
 const items=inRange(data.entries,first,end),net=sum(items),cost=sum(items.filter(e=>e.amount>0))
 const currency=data.currency,show=x=>money(x,currency)
 const current=cycle(now,data.payday)
 const elapsed=daysBetween(first,now<end?now:end)+1,days=daysBetween(first,end)+1
 const budget=data.budget*(yearly?12:1)
 const groups=yearly?Array.from({length:12},(_,i)=>{
   const a=shift(first,0,i)
   return {name:fmt(a,{month:'long'}),color:colors[0],items:inRange(items,a,endOf(a)),day:a}
 }):data.categories.map(c=>({...c,items:items.filter(e=>e.category===c.id)})).filter(c=>c.items.length).sort((a,b)=>sum(b.items)-sum(a.items))
 const max=Math.max(1,...groups.map(g=>Math.abs(sum(g.items))))
 const jump=dir=>setStart([current,shift(first,0,(yearly?12:1)*dir)].sort()[0])
 return <section className="report panel">
  <div className="row"><h1>Insights</h1><div className="switch"><button aria-pressed={!yearly} onClick={()=>mode(false)}>Month</button><button aria-pressed={yearly} onClick={()=>mode(true)}>Year</button></div></div>
  <div className="row pager">
   <IconButton label="Previous period" disabled={first<'1900-02-01'} onClick={()=>jump(-1)}><ChevronLeft/></IconButton>
   <button onClick={()=>setStart(current)} title="Return to current period">{yearly?first.slice(0,4):periodLabel(first)}</button>
   <IconButton label="Next period" disabled={end>=now} onClick={()=>jump(1)}><ChevronRight/></IconButton>
  </div>
  {yearly&&data.payday!==1&&<p className="center">{fmt(first)} {first.slice(0,4)} – {fmt(end)} {end.slice(0,4)}</p>}
  <div className="stats">{[['Net spent',show(net)],['Expenses',show(cost)],['Credits',show(cost-net)],['Daily average',show(Math.round(net/elapsed))]].map(([k,v])=><div key={k}>{k}<b>{v}</b></div>)}</div>
  <div className="pace">
   <div className="row"><h3>{budget?show(Math.abs(budget-net))+(budget>=net?' left':' over budget'):'No budget set'}</h3><button className="link" onClick={openBudget}>{budget?'Edit':'Set'} budget</button></div>
   {!!budget&&<><span className="track"><i style={{width:Math.min(100,Math.max(0,net/budget*100))+'%',background:net>budget?'#c54a56':''}}/></span><p>{show(net)} of {show(budget)} · {Number((net/budget*100).toFixed(1))}% used</p></>}
   {end>now&&!!items.length&&<p>Projected {yearly?'year':'month'} total at your current daily average <b>{show(Math.round(net/elapsed*days))}</b></p>}
  </div>
  <div className="row"><h2>{yearly?'By month':'By category'}</h2><button className="link" onClick={()=>view(first,end)}>View entries <ArrowRight size={15}/></button></div>
  {!groups.length?<div className="empty"><Receipt/><b>No entries this month</b></div>:
  <div className="groups">{groups.map(g=>{
    const amount=sum(g.items)
    return <button key={g.name} disabled={g.day>now} onClick={()=>{if(yearly){setStart(g.day);mode(false)}else view(first,end,g.id)}}>
    <span>{g.icon} {g.name}</span><span className="track"><i style={{width:Math.abs(amount)/max*100+'%',background:amount<0?'#1a9873':g.color}}/></span>
    <strong className={amount<0?'green':''}>{show(amount)}</strong><ChevronRight size={16}/></button>
  })}</div>}
 </section>
}
function Budget({data,apply}){
 const [amount,set]=state(data.budget?String(data.budget/100):'')
 const [day,pick]=state(data.payday)
 return <form onSubmit={e=>{e.preventDefault();apply({...data,budget:parseMoney(amount),payday:day})}}>
 <label>Monthly limit ({data.currency})<input autoFocus placeholder="No limit" aria-label="Monthly limit" inputMode="decimal" value={amount} onChange={e=>{const v=e.target.value.replaceAll(',','');if(/^\d{0,9}(\.\d{0,2})?$/.test(v))set(v.startsWith('.')?'0'+v:v)}}/></label>
 <label>Start each month on<select value={day} onChange={e=>pick(+e.target.value)}>{Array.from({length:28},(_,i)=><option key={i} value={i+1}>Day {i+1}</option>)}</select></label>
 <p>The same limit and start day apply to all months. Leave the limit blank to turn off budgeting.</p>
 <button className="primary">Save budget</button>
 </form>
}
function Manage({data,apply}){
 const [cats,set]=state(data.categories),[current,choose]=state(null),[err,error]=state('')
 const move=(i,j)=>{const a=cats.slice();a.splice(j,0,...a.splice(i,1));set(a)}
 const used=current&&data.entries.some(e=>e.category===current.id)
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
  {used&&<p>Categories with entries can be renamed but cannot be removed.</p>}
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
function Preferences({data,apply,open,sync}){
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
const titles={edit:'Edit entry',delete:'Delete entry?',budget:'Monthly budget',categories:'Categories',prefs:'Settings',account:'Account & sync'}
const compactMode=()=>{if(desktop)window.chrome.webview.hostObjects.sync.ledger.Compact()}
function App({sync}){
 const data=sync.data
 const [,render]=state(0),[now,day]=state(today),[page,setPage]=state('home'),[modal,open]=state(()=>sync.conflict||(sync.account&&!sync.revision&&!sync.dirty&&readGuest()?.entries.length)?'account':''),[item,select]=state(null)
 const [filter,setFilter]=state(clearFilter),[period,setPeriod]=state(''),[toast,tell]=state(null),[err,error]=state(''),[epoch,reset]=state(0)
 const [small,resize]=state(innerWidth<740)
 const current=cycle(now,data.payday)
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
  close();error('');tell({msg,undo,after:d});return true
 }
 function apply(d,message){
  if(commit(d,message||(modal==='categories'?'Categories saved':modal==='budget'?'Budget updated':d.entries===data.entries?'Currency updated':'Backup restored'))){
   setPeriod('')
   if(d.entries!==data.entries){reset(epoch+1);setFilter(clearFilter());setPage('home')}
  }
 }
 function save(e){
  const editing=modal==='edit'
  let entries=editing?data.entries.map(v=>v.id===e.id?e:v):[e,...data.entries]
  entries.sort((a,b)=>b.day.localeCompare(a.day))
  return commit({...data,entries},editing?'Changes saved':money(Math.abs(e.amount),data.currency)+(e.amount<0?' credit saved':' expense saved'),data)
 }
 const edit=e=>{select(e);open('edit')}
 function go(p){setPage(p);setPeriod('');setFilter(clearFilter());window.scrollTo(0,0)}
 function view(from='',to=from,cat=''){go('history');setFilter({...clearFilter(),from,to:to>now?now:to,cat})}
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
 <div className="overview">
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
 {modal==='delete'&&<><p>Remove this {money(Math.abs(item.amount),data.currency)} {item.amount<0?'credit':'expense'} from {currentLabel(item.day,now)}?</p><div className="row"><button className="secondary" onClick={()=>open('edit')}>Cancel</button><button className="secondary danger" onClick={()=>commit({...data,entries:data.entries.filter(e=>e.id!==item.id)},'Entry deleted',data)}>Delete</button></div></>}
 {modal==='budget'&&<Budget {...{data,apply}}/>}
 {modal==='categories'&&<Manage {...{data,apply}}/>}
 {modal==='prefs'&&<Preferences {...{data,apply,open,sync}}/>}
 {modal==='account'&&<Account {...{sync,apply,close,backup}}/>}
 {err&&<p className="danger" role="alert">{err}</p>}
 </Modal>}
 {!modal&&err&&<div className="toast" role="alert"><CircleAlert/>{err}<IconButton label="Dismiss" onClick={()=>error('')}><X/></IconButton></div>}
 {!modal&&toast&&!err&&toast.after===data&&<div className="toast" role="status"><Check/>{toast.msg}{toast.undo&&<button onClick={()=>commit(toast.undo,'Change undone')}>Undo</button>}</div>}
 </>
}
const root=createRoot(document.getElementById('root'))
async function start(){
 const sync=new Sync(()=>{},locked=>{
  if(locked){
   root.render(<main className="connecting"><h2>Signed out in another window</h2><button className="secondary" onClick={()=>location.reload()}>Reopen Pocketday</button></main>)
  }else{document.body.style.visibility='hidden';location.reload()}
 })
 try{
  if(cloudEnabled)root.render(<main className="connecting"><img width="46" src={logo} alt=""/>Opening Pocketday…</main>)
  await sync.start()
  root.render(<App sync={sync}/>)
 }catch{
  root.render(<main className="panel report"><h1>Couldn’t open your data</h1><p>Nothing has been overwritten. Check your connection and allow storage. Cloud accounts need a connection to verify your identity when reopening.</p><button className="secondary" onClick={()=>location.reload()}>Retry</button></main>)
 }
}
window.addEventListener('pageshow',event=>{if(event.persisted&&cloudEnabled)location.reload()})
window.addEventListener('pagehide',()=>{if(cloudEnabled)document.body.style.visibility='hidden'})
start()
