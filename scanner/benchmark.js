import {analyzeExposure,simulate,canonical} from './scanner.js'
// Reference method for the direct-only nine-signature task, not an identity resolver.
function raw(input,inner=true){
 const links=new Map(),calls=[]
 for(const {tx,sig} of input.rows){
  if(!tx||tx.meta.err)continue
  const groups=[{instructions:tx.transaction.message.instructions}]
  if(inner)groups.push(...tx.meta.innerInstructions)
  for(const g of groups)for(const [i,ix] of g.instructions.entries()){
   if(!['system','spl-token','spl-token-2022'].includes(ix.program)||!['transferChecked','transfer'].includes(ix.parsed?.type))continue
   const {source:a,destination:b}=ix.parsed.info
   if(a===b||![a,b].includes(input.address))continue
   const id=a===input.address?b:a
   if(!links.has(id))links.set(id,new Set())
   links.get(id).add(sig)
   if(g.index!=null)calls.push([sig,id])
  }
 }
 return {peers:links.size,repeat:[...links].filter(([,s])=>s.size>=2).map(([id])=>id).sort(),calls:calls.sort()}
}
function reference(input,inner){
 const r=raw(input,inner),a=raw({...input,rows:input.rows.slice(0,1)},inner)
 return [r.repeat,r.calls,[a.peers,r.peers,a.repeat.length,r.repeat.length]]
}
function product(input){
 const {report:r}=analyzeExposure(input)
 const calls=[]
 for(const [i,row] of r.evidence.entries()){
  const tx=input.rows[i].tx
  const outer=tx.transaction.message.instructions
  if(outer.some(x=>['transfer','transferChecked'].includes(x.parsed?.type)&&[x.parsed.info.source,x.parsed.info.destination].includes(input.address)))throw Error('Use the supplied inner-only fixture')
  for(const t of row.transfers)if(t.basis==='direct')calls.push([row.sig,t.peer])
 }
 const {before:a,after:b}=simulate(input,'widen')
 return [r.links.filter(x=>x.count>=2).map(x=>x.id).sort(),calls.sort(),[a.peers,b.peers,a.recurring,b.recurring]]
}
export function benchmark(input,truth){
 const expected=[truth.repeated.map(([id])=>id).sort(),truth.inner.map(c=>[c.sig,c.peer]).sort(),[1,2,0,2]]
 if(input.rows.length!==9||expected[1].length!==9)throw Error('Use the fixed nine-record window')
 const results=[]
 for(const [name,run] of [['Outer instructions only',()=>reference(input,false)],['Parsed RPC records',()=>reference(input,true)],['Plyra Scanner',()=>product(input)]]){
  const times=[]
  let failures=0,value
  for(let i=0;i<21;i++){
   const start=performance.now()
   try{value=run();times.push(performance.now()-start)}catch{failures++}
  }
  times.sort((a,b)=>a-b)
  results.push({name,checks:expected.map((x,i)=>value!=null&&canonical(value[i])===canonical(x)),failures,runs:21,requests:0,medianMs:times.length?+times[Math.floor(times.length/2)].toFixed(4):null,output:value})
 }
 return {expected,results}
}

