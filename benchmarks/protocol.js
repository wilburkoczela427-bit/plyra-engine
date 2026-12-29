import {readFileSync} from 'node:fs'
import {analyze} from '../src/engine.js'
import {compare} from '../src/diff.js'
import {describe} from '../src/exposure.js'
import assert from 'node:assert/strict'
const load=name=>JSON.parse(readFileSync('examples/'+name+'.json','utf8'))
const {cases}=load('frozen'), labels=load('reference'), window=load('window')
const peers=(input,full)=>{
 const records=new Set()
 for(const {sig,tx} of input.rows){
  if(!tx||tx.meta.err)continue
  for(const g of [tx.transaction.message,...(full?tx.meta.innerInstructions:[])]){
   for(const item of g.instructions){
    if(!['system','spl-token','spl-token-2022'].includes(item.program)||!['transfer','transferChecked'].includes(item.parsed?.type))continue
    const {source:a,destination:b}=item.parsed.info
    if(a!==b&&[a,b].includes(input.address))records.add(sig+' '+(a===input.address?b:a))
   }
  }
 }
 return [...records].sort()
}
function direct(input){
 const r=analyze(input)
 return [...new Set(r.evidence.flatMap(e=>(e.transfers||[]).filter(t=>t.basis==='direct').map(t=>e.sig+' '+t.peer)))].sort()
}
function measure(fn){
 const samples=[]
 for(let i=0;i<41;i++){const start=performance.now();fn();samples.push(performance.now()-start)}
 samples.sort((a,b)=>a-b)
 return {medianMs:+samples[20].toFixed(5),p95Ms:+samples[38].toFixed(5)}
}
const methods={outer:c=>peers(c,false),full:c=>peers(c,true),engine:direct}
const rows=cases.map((c,i)=>{
 const l=labels[i]
 assert.equal(c.address,l.address);assert.equal(c.rows[0].sig,l.sig)
 const expected=[...new Set(l.expected.filter(x=>x[2]==='direct').map(([a,b])=>l.sig+' '+(a===c.address?b:a)))].sort()
 const r={account:c.address,signature:l.sig,expected}
 for(const [name,fn] of Object.entries(methods)){
  const found=fn(c)
  r[name]={found,extra:found.filter(x=>!expected.includes(x)).length,missed:expected.filter(x=>!found.includes(x)).length,hits:found.filter(x=>expected.includes(x)).length}
 }
 return r
})
const totals={}
for(const [name,fn] of Object.entries(methods)){
 const sum=key=>rows.reduce((n,x)=>n+x[name][key],0)
 const hits=sum('hits'),extra=sum('extra'),missed=sum('missed')
 totals[name]={hits,extra,missed,precision:hits+extra?hits/(hits+extra):null,recall:hits+missed?hits/(hits+missed):null,...measure(()=>cases.forEach(fn))}
}
const a={...window,rows:window.rows.slice(-1)}, b=window
const manual=()=>{
 const left=analyze(a).links,right=analyze(b).links
 return right.filter(x=>!left.some(y=>y.id===x.id)).map(x=>x.id).sort()
}
const automatic=()=>compare(a,b).links.filter(x=>!x.from).map(x=>x.id).sort()
assert.deepEqual(manual(),automatic())
const diff={added:automatic(),twoScans:measure(manual),comparison:measure(automatic)}
const sizes=[1,10,50,100].map(n=>{
 const source={address:b.address,rows:Array.from({length:n},(_,i)=>b.rows[i%b.rows.length])}
 const body=JSON.stringify(source),start=process.cpuUsage()
 const time=measure(()=>describe(JSON.parse(body)))
 const cpu=process.cpuUsage(start)
 return {n,unique:new Set(source.rows.map(x=>x.sig)).size,bytes:Buffer.byteLength(body),cpuUsPerRun:Math.round((cpu.user+cpu.system)/41),...time,requests:0,failures:0,retries:0,coldRequestBudget:n+4}
})
const failure=load('failed').result
const failed={address:failure.transaction.message.accountKeys[0].pubkey,rows:[{tx:failure,sig:failure.transaction.signatures[0]}]}
const negative=[failed,{address:b.address,rows:[]},{address:b.address,rows:[{sig:a.rows[0].sig,status:'unavailable'}]},{address:b.address,rows:[...a.rows,...a.rows]}].map(x=>analyze(x).evidence.map(e=>e.status))
assert.deepEqual(negative,[['failed'],[],['unavailable'],['parsed','duplicate']])
const tasks=[]
for(const i of [1,15,16,17,25]){
 const {sig,tx}=cases[i].rows[0]
 const all=tx.meta.innerInstructions.flatMap(g=>g.instructions.map((ix,j)=>({ix,j,index:g.index}))).filter(x=>x.ix.parsed?.type==='transferChecked')
 const target=all.find(x=>all.filter(y=>y.ix.parsed.info.source===x.ix.parsed.info.source).length===1)
 if(!target)continue
 const info=target.ix.parsed.info
 tasks.push({i,sig,source:info.source,destination:info.destination,amount:info.tokenAmount.uiAmountString,index:target.index})
}
assert.ok(tasks.length>=3)
assert.ok(new Set(cases.map(c=>c.address)).size>=30)
console.log(JSON.stringify({node:process.version,accounts:cases.length,signatures:new Set(rows.map(r=>r.signature)).size,totals,diff,sizes,negative,tasks,rows},null,2))
