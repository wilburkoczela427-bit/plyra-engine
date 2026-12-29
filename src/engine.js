export const version='1.3.0-rc.1'
export function valid(s){
 if(!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s))return false
 let n=0n
 for(const c of s)n=n*58n+BigInt('123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'.indexOf(c))
 return s.match(/^1*/)[0].length+(n?Math.ceil(n.toString(16).length/2):0)===32
}
export function analyze({address,rows,assets=null,at=null,gaps=[]}){
 if(!valid(address)||!Array.isArray(rows)||rows.length>100)throw Error('Invalid input')
 const seen=new Set()
 const peers=new Map(),programs=new Map()
 function add(map,key,sig){
  if(!map.has(key))map.set(key,new Set())
  map.get(key).add(sig)
 }
 const evidence=rows.map(({sig,tx,status})=>{
  const record={sig,time:tx?.blockTime,slot:tx?.slot}
  if(sig&&seen.has(sig))return {...record,status:'duplicate'}
  if(sig)seen.add(sig)
  if(status||!tx)return {...record,status:status||'missing'}
  const m=tx.transaction?.message,meta=tx.meta
  if(!meta||tx.transaction.signatures?.[0]!==sig||!Array.isArray(m?.instructions)||!m.accountKeys?.some(k=>k.pubkey===address))return {...record,status:'unsupported'}
  if(meta.err)return {...record,status:'failed'}
  const transfers=[],ids=new Set(),owners=new Map()
  let decoded=0,instructions=0
  for(const b of [...(meta.preTokenBalances||[]),...(meta.postTokenBalances||[])]){
   const key=m.accountKeys[b.accountIndex]?.pubkey
   if(!key)continue
   const prior=owners.get(key)
   owners.set(key,valid(b.owner)&&(!owners.has(key)||prior===b.owner)?b.owner:null)
  }
  for(const i of [...m.instructions,...(meta.innerInstructions||[]).flatMap(g=>g.instructions)]){
   instructions++
   if(i.parsed?.type)decoded++
   if(i.programId){ids.add(i.programId);add(programs,i.programId,sig)}
   if(!['system','spl-token','spl-token-2022'].includes(i.program)||!['transfer','transferChecked'].includes(i.parsed?.type))continue
   const p=i.parsed.info
   if(!p||!valid(p.source)||!valid(p.destination)||p.source===p.destination)continue
   const direct=[p.source,p.destination].includes(address)
   const owned=k=>i.program!=='system'&&owners.get(k)===address
   if(!direct&&owned(p.source)===owned(p.destination))continue
   const out=direct?p.source===address:owned(p.source),peer=out?p.destination:p.source
   if(!valid(peer))continue
   transfers.push({peer,source:p.source,destination:p.destination,basis:direct?'direct':'token owner metadata',direction:out?'out':'in',units:String(p.lamports??p.tokenAmount?.amount??p.amount),asset:i.program==='system'?'lamports':p.mint||'token base units'})
   add(peers,peer,sig)
  }
  return {...record,status:'parsed',decoded,instructions,transfers,programs:[...ids]}
 })
 function list(map){return [...map].map(([id,s])=>({id,count:s.size,signatures:[...s]})).sort((a,b)=>b.count-a.count)}
 const links=list(peers)
 const parsedRows=evidence.filter(x=>x.status==='parsed')
 const count=key=>parsedRows.reduce((n,x)=>n+x[key],0)
 const hours=Array(24).fill(0)
 for(const x of parsedRows)if(Number.isFinite(x.time))hours[new Date(x.time*1000).getUTCHours()]++
 const timed=hours.reduce((a,b)=>a+b,0)
 const incidences=links.reduce((n,x)=>n+x.count,0)
 const metrics={hours,timed,decoded:count('decoded'),instructions:count('instructions'),
  repeatShare:links.length?links.filter(x=>x.count>=2).length/links.length:null,
  concentration:incidences?links.reduce((s,x)=>s+(x.count/incidences)**2,0):null,
  peakShare:timed?Math.max(...hours)/timed:null}
 return {metrics,version,address,at,assets,gaps,total:rows.length,parsed:evidence.filter(e=>e.status==='parsed').length,links,repeated:links.filter(l=>l.count>1).length,programs:list(programs),evidence}
}