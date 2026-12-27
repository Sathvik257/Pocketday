import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defaults,checkData,cycle,endOf,shift,parseMoney,sum,money,inRange,daysBetween,csv,uid} from '../src/model.js'
const e={id:uid(),day:'2024-02-29',amount:1999,note:'="x", taco',category:'c0'}
const data={...defaults(),entries:[e,{...e,amount:-999,id:uid(),day:'2024-03-10'}]}
test('cycle boundaries include leap days, handle year changes',()=>{
 assert.equal(cycle('2025-01-02',25),'2024-12-25')
 assert.equal(cycle('2025-01-25',25),'2025-01-25')
 assert.equal(endOf('2024-02-01'),'2024-02-29')
 assert.equal(endOf('2024-12-25'),'2025-01-24')
 assert.equal(daysBetween('2024-02-01','2024-03-01'),29)
 for(let day=1;day<=28;day++)for(let m=-12;m<12;m++){
   let start=shift('2024-01-'+String(day).padStart(2,'0'),0,m)
   assert.equal(cycle(endOf(start),day),start)
   assert.equal(cycle(shift(endOf(start),1),day),shift(start,0,1))
 }
})
test('amounts and refunds use integer hundredths',()=>{
 assert.equal(parseMoney('10.29'),1029)
 assert.equal(parseMoney('5.'),500)
 assert.equal(parseMoney('0.1')+parseMoney('0.2'),30)
 for(const s of ['1.005','-11','1e9','Infinity','', '1000000000'])assert.equal(parseMoney(s),0)
 assert.equal(sum(data.entries),1000)
 assert.equal(money(-123456789,'INR'),'−₹12,34,567.89')
 assert.equal(sum(inRange(data.entries,'2024-02-29','2024-02-29')),1999)
})
test('reject corrupt, duplicate, orphaned, and out-of-range backups',()=>{
 assert.equal(checkData(data),data)
 for(const d of [{categories:[]},{entries:[e,e]},{payday:32},{history:[{}]},{rules:[{}]},{currency:'toString'},{budget:-1},...['2025-02-29','2024-13-05'].map(day=>({entries:[{...e,day}]})),{entries:[{...e,category:'oops'}]},{entries:[{...e,amount:0.5}]}])assert.throws(()=>checkData({...data,...d}))
})
test('CSV quotes punctuation and guards formula-like notes, signs refunds',()=>{
 const out=csv(data.entries,data)
 assert.ok(out.includes('"\'=""x"", taco"'))
 assert.ok(out.endsWith('INR,-9.99'))
})

import {mergeBackup} from '../src/model.js'
test('device transfers are idempotent and protect edits and currency',()=>{
 const local={...defaults(),entries:[{...e,note:'changed'}],budget:5500}
 const other={...data,categories:data.categories.map(c=>c.id==='c0'?{...c,name:'Brunch'}:c)}
 const m=mergeBackup(local,other)
 assert.equal(m.count,1);assert.equal(m.conflicts,1)
 assert.equal(m.result.budget,5500)
 assert.equal(m.result.entries[1].note,'changed')
 assert.notEqual(m.result.entries[0].category,'c0')
 const again=mergeBackup(m.result,other)
 assert.equal(again.count,0);assert.equal(again.skipped,1)
 assert.ok(mergeBackup(local,{...data,currency:'USD'}).reason)
})

import {anchor,readAmount} from '../src/model.js'
import {threshold,limits,schedule,changeEntry} from '../src/ledger.js'
import {reconcile} from '../src/reconcile.js'
test('strict groups and precision in amount fields',()=>{
 for(const v of ['1,2,3','12,50','12.345','12abc34','1e3','1234567890','0,000',',000','1.00,0','12,345,6','01,000','-50','+3','2 2','1..1']){
  assert.equal(parseMoney(v),0,v)
  assert.ok(readAmount(v).error)
 }
 assert.equal(parseMoney('1,000.50'),100050)
 assert.equal(parseMoney('1,00,000.50'),10000050)
 assert.equal(parseMoney('1,00,000.50','USD'),0)
 assert.equal(parseMoney('999,999,999.99'),99999999999)
 assert.equal(parseMoney('.05'),5)
})
test('clamped paydays do not drift after February',()=>{
 assert.equal(cycle('2024-02-28',31),'2024-01-31')
 assert.equal(cycle('2024-02-29',31),'2024-02-29')
 assert.equal(endOf('2024-02-29',31),'2024-03-30')
 for(let i=0;i<48;i++)for(const d of [29,30,31]){
  const start=anchor('2023-01-01',d,i)
  assert.equal(cycle(endOf(start,d),d),start)
  assert.equal(shift(endOf(start,d),1),anchor(start,d,1))
 }
})
test('thresholds use net spending at the exact minor unit',()=>{
 for(const [amount,expected] of [[0,0],[-900,0],[7999,0],[8000,80],[8999,80],[9000,90],[9999,90],[10000,100],[11000,100]])assert.equal(threshold(amount,10000),expected)
 const given=defaults()
 given.categories[0].limit=1000
 given.entries=[{...e,amount:900},{...e,id:'refund',amount:-100}]
 assert.equal(limits(given,'2024-02-29')[0].level,80)
})
test('recurring catch-up is stable on leap day, after deletion, and across devices',()=>{
 const day='2024-01-31'
 const source={...defaults(),rules:[{id:uid(),start:day,next:day,every:'monthly',amount:199,category:'c0',note:'Plan'}]}
 const x=schedule(source,'2024-03-31')
 assert.deepEqual(x.entries.map(v=>v.day),['2024-03-31','2024-02-29','2024-01-31'])
 assert.equal(reconcile(source,x,schedule(source,'2024-03-31')).result.entries.length,3)
 const removed=changeEntry(x,x.entries[1],true)
 assert.equal(schedule(removed,'2024-03-31').entries.length,2)
 assert.equal(checkData(removed).history[0].entry.amount,199)
 const annual={...source.rules[0],start:'2024-02-29',next:'2024-02-29',every:'yearly'}
 assert.equal(schedule({...source,rules:[annual]},'2028-02-29').entries[0].day,'2028-02-29')
})
test('10,001 sample entries validate, export and fit normal storage',()=>{
 const sample={...defaults(),entries:Array.from({length:10001},(_,n)=>({...e,id:uid(),note:'Sample '+n}))}
 assert.equal(checkData(sample).entries.length,10001)
 assert.equal(csv(sample.entries,sample).split('\r\n').length,10002)
 assert.ok(Buffer.byteLength(JSON.stringify(sample))<1500000)
})

test('Payment methods round-trip, differentiate edits, export and repeat',()=>{
 const legacy={...defaults(),entries:[{id:'old',category:'c0',amount:800,day:'2026-05-01',note:''}]}
 const tagged=structuredClone(legacy)
 tagged.entries[0].method='upi'
 assert.equal(mergeBackup(legacy,tagged).conflicts,1)
 assert.match(csv(legacy.entries,legacy),/Unspecified,INR,8.00/)
 assert.match(csv(tagged.entries,tagged),/UPI,INR,8.00/)
 const rule={...tagged.entries[0],id:'bill',start:'2026-05-02',next:'2026-05-02',every:'monthly',method:'bank'}
 const expanded=schedule({...tagged,rules:[rule]},'2026-06-03')
 assert.deepEqual(checkData(JSON.parse(JSON.stringify(expanded))).entries.map(x=>x.method),['bank','bank','upi'])
 for(const method of ['wire','toString',true,null,{},['cash']]){
  assert.throws(()=>checkData({...legacy,entries:[{...legacy.entries[0],method}]}))
  assert.throws(()=>checkData({...legacy,rules:[{...rule,method}]}))
 }
})
