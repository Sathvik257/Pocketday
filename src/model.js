export const currencies = {INR:'₹', USD:'$', EUR:'€', GBP:'£', AUD:'A$', CAD:'C$', SGD:'S$', AED:'AED', NZD:'NZ$', PHP:'₱', MYR:'RM', PKR:'Rs', BDT:'৳', LKR:'Rs', CHF:'CHF', ZAR:'R', BRL:'R$', CNY:'¥', JPY:'¥', IDR:'Rp', THB:'฿', KRW:'₩', SAR:'SAR', MXN:'MX$', NPR:'Rs'}
export const methods = {'':'Unspecified',upi:'UPI',cash:'Cash',card:'Card',bank:'Bank transfer',wallet:'Wallet',other:'Other'}
const validMethod=e=>e.method===undefined||(typeof e.method==='string'&&Object.hasOwn(methods,e.method))
export const methodLabel=e=>methods[e.method||'']
export const colors = ['#7356de','#3991de','#d7519b','#dc8c29','#36a179','#df5c63','#9470db','#67758e','#249ea7','#9e6b4d']
export const defaults = () => ({
  version:1, currency:'INR', payday:1, budget:0, entries:[],
  categories:['Food','Transport','Shopping','Bills','Groceries','Health','Fun','Other'].map((name,i)=>({
    name,id:'c'+i,icon:['🍔','🚕','🛍️','🧾','🛒','💊','🍿','📦'][i],color:colors[i]
  }))
})
export const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')
const pad = n => String(n).padStart(2,'0')
export const iso = d => [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
export const date = s => new Date(s+'T12:00:00')
export const validDay = s => typeof s==='string' && /^\d{4}-\d\d-\d\d$/.test(s) && s>='1900-01-01' && iso(date(s))===s
export function shift(s,days=0,months=0){
  const d=date(s)
  d.setMonth(d.getMonth()+months)
  d.setDate(d.getDate()+days)
  return iso(d)
}
export const fmt = (s,options={day:'numeric',month:'short'}) => date(s).toLocaleDateString('en-GB',options)
export const daysBetween = (a,b) => Math.round((date(b)-date(a))/86400000)
export function cycle(day,payday){
  const start=anchor(day,payday)
  return day<start ? anchor(start,payday,-1) : start
}
export function anchor(day,payday,months=0){
  const first=shift(day.slice(0,8)+'01',0,months)
  const last=shift(first,-1,1)
  return first.slice(0,8)+pad(Math.min(payday,+last.slice(-2)))
}
export const endOf = (start,payday=+start.slice(-2)) => shift(anchor(start,payday,1),-1)
export function periodLabel(start,payday){
  const end=endOf(start,payday)
  return start.endsWith('-01') ? fmt(start,{month:'long',year:'numeric'}) : fmt(start)+(start.slice(0,4)!==end.slice(0,4)?' '+start.slice(0,4):'')+' – '+fmt(end,{day:'numeric',month:'short',year:'numeric'})
}
export const inRange = (items,from,to) => items.filter(e=>(!from||e.day>=from)&&(!to||e.day<=to))
export const sum = entries => entries.reduce((total,e)=>total+e.amount,0)
// Validate the original text before normalizing grouping. Never reuse a previous value.
export function readAmount(raw,currency='INR'){
  const invalid=error=>({amount:0,error})
  const s=String(raw).trim()
  if(!s)return invalid('Enter an amount above zero.')
  if(!/^[0-9,.]+$/.test(s))return invalid('Use digits and a decimal point only.')
  const [integer,decimal='',extra]=s.split('.')
  if(extra!==undefined||decimal.includes(','))return invalid('Use one decimal point, for example 12.50.')
  if(decimal.length>2)return invalid('Use at most two decimal places.')
  if(integer.includes(',')){
    const standard=/^[1-9]\d{0,2}(,\d{3})+$/.test(integer)
    const indian=currency==='INR'&&/^[1-9]\d?(,\d{2})+,\d{3}$/.test(integer)
    if(!standard&&!indian)return invalid('Check comma placement. Try 1,000.50 or 12.50.')
  }
  const digits=integer.replaceAll(',','')
  if(digits.length>9)return invalid('Enter at most nine digits before the decimal point.')
  const amount=Number(digits)*100+Number(decimal.padEnd(2,'0'))
  return amount?{amount,error:''}:invalid('Enter an amount above zero.')
}
export const parseMoney=(raw,currency)=>readAmount(raw,currency).amount
export const number = (amount,currency,decimals=true) => (Math.abs(amount)/100).toLocaleString(currency==='INR'?'en-IN':'en-US',{minimumFractionDigits:decimals?2:0,maximumFractionDigits:2})
export const money = (amount,currency,decimals=true) => (amount<0?'−':'')+currencies[currency]+(currencies[currency].length>=3?' ':'')+number(amount,currency,decimals)
export function checkData(obj) {
  const fail=()=>{throw Error('Invalid Pocketday backup. Choose an original JSON backup file.')}
  const idOk=id=>typeof id==='string' && /^[a-zA-Z0-9-]{1,64}$/.test(id)
  const amountOk=n=>Number.isSafeInteger(n)&&Math.abs(n)<100000000000
  if(!obj || obj.version!==1 || !Object.hasOwn(currencies,obj.currency) || typeof obj.currency!=='string' ||
    !Number.isInteger(obj.payday) || obj.payday<1 || obj.payday>31 || !amountOk(obj.budget) || obj.budget<0 ||
    !Array.isArray(obj.entries) || !Array.isArray(obj.categories) || !obj.categories.length || obj.categories.length>60) fail()
  const cats=new Set(), ids=new Set()
  for(const c of obj.categories) {
    if(!c || !idOk(c.id) || cats.has(c.id) || typeof c.name!=='string' || !c.name.trim() || c.name.length>24 ||
      typeof c.icon!=='string' || !c.icon.trim() || c.icon.length>20 || typeof c.color!=='string' || !/^#[0-9a-f]{6}$/i.test(c.color)) fail()
    if(c.limit!==undefined&&(!amountOk(c.limit)||c.limit<0))fail()
    cats.add(c.id)
  }
  let gross=0
  for(const e of obj.entries) {
    if(!e || !validMethod(e) || !idOk(e.id) || ids.has(e.id) || !cats.has(e.category) || !validDay(e.day) || !amountOk(e.amount) || !e.amount ||
      typeof e.note!=='string' || e.note.length>250) fail()
    gross+=Math.abs(e.amount)
    ids.add(e.id)
  }
  if(!Number.isSafeInteger(gross)) fail()
  const uniqueList=items=>{
    if(!Array.isArray(items)||items.length>100)fail()
    const keys=new Set()
    for(const x of items){
      if(!x||!idOk(x.id)||keys.has(x.id))fail()
      keys.add(x.id)
    }
  }
  const validRecord=e=>e&&validMethod(e)&&idOk(e.id)&&cats.has(e.category)&&amountOk(e.amount)&&e.amount!==0&&typeof e.note==='string'&&e.note.length<=250
  if(obj.history!==undefined){
    uniqueList(obj.history)
    for(const h of obj.history)if(!validRecord(h.entry)||!validDay(h.entry.day)||!['edit','delete'].includes(h.kind)||
      !Number.isSafeInteger(h.at)||h.at<0||h.at>8640000000000000)fail()
  }
  if(obj.rules!==undefined){
    uniqueList(obj.rules)
    for(const r of obj.rules)if(!validRecord(r)||r.id.length>40||r.amount<0||!validDay(r.start)||!validDay(r.next)||r.next<r.start||
      !['daily','weekly','monthly','yearly'].includes(r.every))fail()
  }
  return obj
}
const key='pocketday.v1'
// Import only new IDs. A backup without change history cannot safely resolve edits.
export function mergeBackup(local,other){
  checkData(other)
  if(local.currency!==other.currency)return {reason:'Currencies differ. Only backups in '+local.currency+' can be combined with this ledger.'}
  const existing=new Map(local.entries.map(e=>[e.id,e]))
  const categories=[...local.categories], mapped=new Map(), additions=[]
  let skipped=0,conflicts=0
  for(const e of other.entries){
    const prior=existing.get(e.id)
    const category=other.categories.find(c=>c.id===e.category)
    if(prior){
      if(prior.amount!==e.amount||prior.day!==e.day||prior.note!==e.note||methodLabel(prior)!==methodLabel(e)||
         categories.find(c=>c.id===prior.category).name!==category.name)conflicts++
      else skipped++
      continue
    }
    if(!mapped.has(category.id)){
      let match=categories.find(c=>c.name.trim().toLowerCase()===category.name.trim().toLowerCase())
      if(!match){
        if(categories.length>=60)return {reason:'This backup would exceed 60 categories.'}
        match=categories.some(c=>c.id===category.id)?{...category,id:uid()}:category
        categories.push(match)
      }
      mapped.set(category.id,match.id)
    }
    additions.push({...e,category:mapped.get(category.id)})
  }
  const entries=[...local.entries,...additions].sort((a,b)=>b.day.localeCompare(a.day))
  return {result:{...local,categories,entries},count:additions.length,skipped,conflicts}
}
const native=windowHost()
function windowHost(){ return globalThis.chrome?.webview?.hostObjects?.sync?.ledger }
export const desktop=!!native
const readRaw=()=>native?native.Read():localStorage.getItem(key)
let last
export function loadData(){
  last=readRaw()
  return last==null || last==='' ? defaults() : checkData(JSON.parse(last))
}
export function store(data){
  const content=JSON.stringify(checkData(data))
  if(readRaw()!==last) throw Error('Your data changed in another window. Reload before making changes.')
  if(native) native.Write(content)
  else {
    if(last)localStorage.setItem(key+'.previous',last)
    localStorage.setItem(key,content)
  }
  last=content
}
export function guestPrevious(){
  const raw=native?native.Previous():localStorage.getItem(key+'.previous')
  return raw?checkData(JSON.parse(raw)):null
}
export function csv(entries,data){
  const safe=v=>'"'+(/^[\s\u0000-\u001f]*[=+@\-]/.test(v)?"'":'')+v.replaceAll('"','""')+'"'
  const names=new Map(data.categories.map(c=>[c.id,c.name]))
  return '\ufeffDate,Type,Category,Note,Payment method,Currency,Net expense\r\n'+entries.map(e=>[e.day,e.amount<0?'Credit':'Expense',safe(names.get(e.category)),safe(e.note),methodLabel(e),data.currency,(e.amount/100).toFixed(2)].join(',')).join('\r\n')
}
