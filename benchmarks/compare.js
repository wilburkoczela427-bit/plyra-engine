import {readFileSync} from 'node:fs'
import {analyze} from '../src/engine.js'
import assert from 'node:assert/strict'
const input=JSON.parse(readFileSync('examples/window.json'))
// Independent endpoint scan, limited to this token account.
function scan(inner){
 const pairs=new Map()
 for(const {tx,sig} of input.rows){
  if(tx.meta.err)continue
  const groups=[tx.transaction.message,...(inner?tx.meta.innerInstructions:[])]
  for(const {instructions} of groups)for(const {parsed} of instructions){
   if(!/^transfer(Checked)?$/.test(parsed?.type))continue
   const {source,destination}=parsed.info
   if(source===destination||![source,destination].includes(input.address))continue
   const key=source===input.address?destination:source
   if(!pairs.has(key))pairs.set(key,new Set())
   pairs.get(key).add(sig)
  }
 }
 return [...pairs].map(([key,s])=>[key,[...s].sort()]).sort()
}
const r=analyze(input),expected=scan(true)
assert.deepEqual(r.links.map(x=>[x.id,x.signatures.sort()]).sort(),expected)
const runs=[]
for(let i=0;i<201;i++){
 const t=performance.now();analyze(input);runs.push(performance.now()-t)
}
console.log(JSON.stringify({node:process.version,records:r.total,topLevelPeers:scan(false).length,referencePeers:expected.length,enginePeers:r.links.length,repeated:r.repeated,programs:r.programs.length,medianMs:+runs.sort((a,b)=>a-b)[100].toFixed(3),metrics:r.metrics,links:r.links},null,2))