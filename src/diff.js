import {analyze} from './engine.js'
export function compare(before,after){
 if(before.address!==after.address)throw Error('Choose two reports for the same address.')
 const a=analyze(before),b=analyze(after)
 function changes(left,right){
  const ids=new Set([...left,...right].map(x=>x.id))
  return [...ids].map(id=>{
   const prev=left.find(x=>x.id===id),next=right.find(x=>x.id===id)
   return {id,from:prev?.count||0,to:next?.count||0,previous:prev?.signatures||[],current:next?.signatures||[]}
  })
 }
 const links=changes(a.links,b.links)
 const mints=r=>[...new Set(r.assets.filter(x=>BigInt(x.amount)>0n).map(x=>x.mint))]
 const assets=a.assets&&b.assets&&!a.gaps.length&&!b.gaps.length?mints(b).filter(k=>!mints(a).includes(k)):null
 const shared=a.evidence.filter(x=>x.status==='parsed'&&b.evidence.some(y=>y.status==='parsed'&&y.sig===x.sig)).length
 return {a,b,shared,links,assets,programs:changes(a.programs,b.programs),newRepeated:links.filter(l=>l.from<2&&l.to>=2)}
}
export function cost(n,size,rate,retry,budget){
 if(![n,size,rate,retry,budget].every(x=>Number.isFinite(x)&&x>=0)||!Number.isInteger(n)||!Number.isInteger(size)||size>100||retry>200)throw Error('Check your inputs.')
 const per=(4+size)*(1+retry/100),unit=per*rate/1000
 return {per,unit,daily:per*n,monthly:unit*n*30,capacity:unit?Math.floor(budget/unit):null,days:unit*n?budget/(unit*n):null}
}