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
 for(const d of [{categories:[]},{entries:[e,e]},{payday:29},{currency:'toString'},{budget:-1},...['2025-02-29','2024-13-05'].map(day=>({entries:[{...e,day}]})),{entries:[{...e,category:'oops'}]},{entries:[{...e,amount:0.5}]}])assert.throws(()=>checkData({...data,...d}))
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
