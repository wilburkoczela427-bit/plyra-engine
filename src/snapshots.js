import {describe,markdown,standalone} from './exposure.js'
export function snapshots(out,input,make){
 const bar=make(out,'section','','box')
 make(bar,'small','EXPOSURE REPORT / LOCAL HISTORY')
 make(bar,'h3','What changed since last time?')
 make(bar,'p','Saved snapshots include public activity and balances in this browser. Anyone with access to this profile can read them. Exports include public addresses.')
 const list=make(bar,'select','');list.setAttribute('aria-label','Earlier snapshot')
 const action=make(bar,'div','','flex trace')
 const msg=make(bar,'p','')
 const info=make(bar,'div','','row')
 const key='plyra.exposure.v1.'+input.address
 let all=[]
 function refresh(){
  list.replaceChildren(new Option('Current window only',''))
  all.forEach((v,i)=>list.add(new Option(v.saved+' · '+v.input.rows.length+' records',String(i))))
 }
 try{all=JSON.parse(localStorage.getItem(key)||'[]');if(!Array.isArray(all))throw Error()}catch{all=[];msg.textContent='Browser history unavailable.'}
 const previous=()=>list.value===''?null:all[+list.value].input
 function show(){
  const r=describe(input,previous())
  info.replaceChildren()
  make(info,'small',r.timeline.reduce((n,x)=>n+x.calls.length,0)+' INNER TRANSFERS · '+r.repeated.length+' REPEATED PEERS')
  if(r.added){
   make(info,'p',r.added.length+' new in this window · '+r.shared+' shared signatures. Incomplete windows can hide links.')
   r.added.forEach(id=>make(info,'code',id))
  }
  const view=make(info,'details','')
  make(view,'summary','Inspect the timeline & inner calls')
  for(const e of r.timeline){
   const row=make(view,'div','','row')
   const a=make(row,'a','Slot '+(e.slot??'—')+' · '+e.status+' ↗')
   if(/^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(e.sig)){a.href='https://explorer.solana.com/tx/'+e.sig;a.rel='noreferrer';a.target='_blank'}
   for(const x of e.calls)make(row,'p','Outer '+x.parent+' / inner '+x.inner+' · '+x.info.destination+' · '+(x.info.tokenAmount?.uiAmountString??x.info.amount??x.info.lamports)+(x.info.tokenAmount?' tokens':' base units'))
  }
 }
 list.onchange=show
 make(action,'button','Save snapshot').onclick=()=>{
  try{
   if(all.length>=5)throw Error('Remove a snapshot first. Five per address.')
   const next=[{saved:new Date().toISOString(),input:structuredClone(input)},...all]
   localStorage.setItem(key,JSON.stringify(next));all=next;refresh();show();msg.textContent='Saved on this device.'
  }catch(e){msg.textContent='Could not save. '+e.message}
 }
 make(action,'button','Remove selected').onclick=()=>{
  if(list.value===''){msg.textContent='Choose a saved snapshot first.';return}
  try{const next=all.filter((_,i)=>i!==+list.value)
   if(next.length)localStorage.setItem(key,JSON.stringify(next));else localStorage.removeItem(key)
   all=next;refresh();show();msg.textContent='Removed from this browser.'
  }catch{msg.textContent='Storage unavailable.'}
 }
 for(const [ext,fn] of [['html',standalone],['md',markdown],['json',r=>JSON.stringify({report:r,input,previous:previous()},null,2)]]){
  make(action,'button','Report .'+ext+' ↓').onclick=()=>{
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([fn(describe(input,previous()))],{type:'application/octet-stream'}))
   a.download='plyra-exposure.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
  }
 }
 refresh();show()
}
