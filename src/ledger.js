import {anchor,cycle,shift,endOf,inRange,sum,uid} from './model.js'
export const ordered=entries=>entries.sort((a,b)=>b.day.localeCompare(a.day))
export function changeEntry(data,entry,remove=false){
 const prior=data.entries.find(e=>e.id===entry.id)
 const entries=data.entries.filter(e=>e.id!==entry.id)
 if(!remove)entries.unshift(entry)
 const next={...data,entries:ordered(entries)}
 if(prior){
  const record={id:uid(),kind:remove?'delete':'edit',at:Date.now(),entry:prior}
  next.history=[record,...(data.history||[])].slice(0,100)
 }
 return next
}
export function schedule(data,now){
 if(!data.rules?.some(r=>r.next<=now))return data
 const ids=new Set(data.entries.map(e=>e.id)),added=[]
 const rules=data.rules.map(r=>{
  let day=r.next
  while(day<=now){
   if(added.length>=10000)throw Error('Too many scheduled entries. Review your subscriptions.')
   const id='due-'+r.id+'-'+day
   if(!ids.has(id))added.push({id,amount:r.amount,category:r.category,note:r.note,day,...(r.method?{method:r.method}:{})})
   day=r.every==='weekly'?shift(day,7):r.every==='daily'?shift(day,1):
    anchor(day,+r.start.slice(-2),r.every==='monthly'?1:12)
  }
  return {...r,next:day}
 })
 return {...data,rules,entries:ordered([...added,...data.entries])}
}
export function threshold(spent,limit){
 if(!limit||spent<0)return 0
 return [100,90,80].find(t=>spent>=Math.ceil(limit*t/100))||0
}
export function limits(data,now){
 const start=cycle(now,data.payday)
 const entries=inRange(data.entries,start,endOf(start,data.payday))
 const rows=[{name:'Monthly',limit:data.budget,spent:sum(entries)}]
 for(const c of data.categories)if(c.limit)rows.push({name:c.name,limit:c.limit,spent:sum(entries.filter(e=>e.category===c.id))})
 return rows.filter(row=>row.limit).map(row=>({...row,level:threshold(row.spent,row.limit)}))
}
