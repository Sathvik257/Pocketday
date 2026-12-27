import {checkData} from './model.js'
export const maxBytes=1500000
export const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
// Use the last acknowledged snapshot to distinguish a deletion from an addition.
// A simultaneous edit to the same value is safe. Divergent changes need a decision.
export function reconcile(base,local,remote,preferLocal=false){
 let conflicts=0
 function choose(a,b,c){
  if(same(a,b))return c
  if(same(a,c)||same(b,c))return b
  conflicts++
  return preferLocal?b:c
 }
 const result={version:1}
 for(const field of ['currency','budget','payday','categories'])
  result[field]=choose(base[field],local[field],remote[field])
 if((local.currency!==remote.currency)&&(!same(local.entries,base.entries)||!same(remote.entries,base.entries)))conflicts++
 const [a,b,c]=[base,local,remote].map(d=>new Map(d.entries.map(e=>[e.id,e])))
 const ids=new Set([...b.keys(),...c.keys()])
 result.entries=[...ids].map(id=>choose(a.get(id),b.get(id),c.get(id))).filter(Boolean)
 result.entries.sort((x,y)=>y.day.localeCompare(x.day))
 try{checkData(result)}catch{return {conflicts:conflicts+1,result:null}}
 return {conflicts,result}
}
