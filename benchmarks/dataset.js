import {readFileSync} from 'node:fs'
import {analyze} from '../src/engine.js'
const {cases}=JSON.parse(readFileSync('examples/frozen.json'))
const times=[]
const rows=cases.map(c=>{
 const t=c.rows[0].tx
 const inst=[...t.transaction.message.instructions,...t.meta.innerInstructions.flatMap(g=>g.instructions)]
 const refs=new Set()
 for(const {parsed,program} of inst){
  if(!['system','spl-token','spl-token-2022'].includes(program)||!['transfer','transferChecked'].includes(parsed?.type))continue
  const {source,destination}=parsed.info
  if(source!==destination&&[source,destination].includes(c.address))refs.add(source===c.address?destination:source)
 }
 const start=performance.now(),r=analyze(c)
 times.push(performance.now()-start)
 const hits=r.evidence[0].transfers||[],direct=new Set(hits.filter(h=>h.basis==='direct').map(h=>h.peer))
 return {label:c.label,address:c.address,sig:c.rows[0].sig,parsed:r.parsed,typed:r.metrics.decoded,total:r.metrics.instructions,ownerEdges:hits.filter(h=>h.basis!=='direct').length,reference:refs.size,extra:[...direct].filter(x=>!refs.has(x)).length,missed:[...refs].filter(x=>!direct.has(x)).length}
})
times.sort((a,b)=>a-b)
console.log(JSON.stringify({rows,p50:times[Math.ceil(times.length*.5)-1],p95:times[Math.ceil(times.length*.95)-1]},null,2))
