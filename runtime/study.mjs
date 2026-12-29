import {readFileSync,writeFileSync,renameSync,existsSync} from 'node:fs'
import {randomUUID,randomInt} from 'node:crypto'
import {join} from 'node:path'

export function createStudy(tasks,dir){
 const path=join(dir,'pairs-v2.json')
 const sessions=new Map(),seen=new Map()
 const blank=()=>({pairs:0,points:0,correct:0,timeout:0,seconds:0})
 const initial={version:2,submitted:0,excluded:0,orders:{Plyra:0,Explorer:0},Plyra:blank(),Explorer:blank()}
 let stats=existsSync(path)?JSON.parse(readFileSync(path,'utf8')):initial
 const sweep=setInterval(()=>{
  for(const [id,s] of sessions)if(Date.now()-s.born>720000)sessions.delete(id)
  for(const [addr,end] of seen)if(Date.now()>end)seen.delete(addr)
 },30000);sweep.unref()
 return (method,body,address)=>{
  const fail=msg=>{throw new Error(msg)}
  if(method==='GET')return stats
  if(body.action==='start'){
   if(seen.has(address)||sessions.size>=500||seen.size>=10000)fail('Please wait before starting another pair.')
   const token=randomUUID(),t=tasks[randomInt(tasks.length)],order=randomInt(2)?['Explorer','Plyra']:['Plyra','Explorer']
   sessions.set(token,{t,order,born:Date.now(),runs:[]})
   seen.set(address,Date.now()+60000)
   return {token,i:t.i,source:t.source,sig:t.sig,order}
  }
  const s=sessions.get(body.token)
  if(!s||Date.now()-s.born>720000)fail('Session expired. Start again.')
  if(body.action==='begin'&&!s.start&&s.runs.length<2){
   s.start=Date.now()
   return {tool:s.order[s.runs.length]}
  }
  if(body.action==='finish'&&s.start&&s.runs.length<2){
   const seconds=Math.min(180,Math.ceil((Date.now()-s.start)/1000))
   const timeout=seconds>=180||body.stop===true
   const expected=[s.t.destination.slice(-6),s.t.amount,String(s.t.index)]
   const points=timeout?0:expected.filter((x,i)=>x===body.answers?.[i]).length
   s.runs.push({seconds,timeout,points})
   delete s.start
   return s.runs.length===1?{done:false}:{done:true,runs:s.runs}
  }
  if(body.action==='submit'&&s.runs.length===2&&body.consent===true&&typeof body.excluded==='boolean'){
   const next=structuredClone(stats)
   next.submitted++
   if(body.excluded)next.excluded++
   else{
    next.orders[s.order[0]]++
    s.runs.forEach((run,i)=>{
     const item=next[s.order[i]]
     item.pairs++;item.points+=run.points;item.correct+=Number(run.points===3)
     item.timeout+=Number(run.timeout);item.seconds+=run.seconds
    })
   }
   writeFileSync(path+'.tmp',JSON.stringify(next),{mode:0o600})
   renameSync(path+'.tmp',path)
   stats=next;sessions.delete(body.token)
   return stats
  }
  fail('Invalid step.')
 }
}
