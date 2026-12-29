import {compare,cost} from './diff.js'
const $=s=>document.querySelector(s)
function el(p,t,s,c=''){
 const n=document.createElement(t);n.textContent=s;n.className=c;p.append(n);return n
}
function stat(grid,k,v){
 const card=el(grid,'div','','box');el(card,'small',k);el(card,'h3',v)
}
if($('#lab')){
 const update=()=>{
  const root=$('#result');root.replaceChildren()
  try{
   const c=cost(...Array.from($('#lab').querySelectorAll('input'),x=>x.valueAsNumber))
   for(const [k,v] of Object.entries({'Attempts / lookup':c.per,'Daily requests':c.daily,'USD / lookup':c.unit,'USD / 30 days':c.monthly,'Funded lookups':c.capacity,'Budget days':c.days}))stat(root,k,v==null?'—':v.toLocaleString('en-US',{maximumFractionDigits:6}))
  }catch(e){root.textContent=e.message}
 }
 $('#lab').oninput=update;$('#lab').onsubmit=e=>e.preventDefault();update()
}
if($('#diff')){
 async function show(files){
  const root=$('#result');root.replaceChildren()
  try{
   const [before,after]=await Promise.all(files.map(async file=>{
    if(typeof file==='string')return (await fetch(file)).json()
    if(!file||file.size>32000000)throw Error('Select two JSON files under 32 MB each.')
    return JSON.parse(await file.text())
   }))
   const d=compare(before,after)
   el(root,'small','ACCOUNT / '+d.a.address)
   const grid=el(root,'div','','stats')
   stat(grid,'New peers',d.links.filter(x=>!x.from).length)
   stat(grid,'New programs',d.programs.filter(x=>!x.from).length)
   stat(grid,'Became repeat',d.newRepeated.length)
   stat(grid,'New assets',d.assets?.length??'—')
   for(const [label,r] of [['A',d.a],['B',d.b]]){
    const times=r.evidence.map(x=>x.time).filter(Number.isFinite)
    el(root,'p',label+' · '+r.parsed+'/'+r.total+' parsed · '+(times.length?[Math.min(...times),Math.max(...times)].map(t=>new Date(t*1000).toISOString()).join(' → '):'No timestamps'))
   }
   el(root,'p',d.shared+' shared signatures. New means visible only in B. Missing records or different windows can change the result. No conclusion about deletion or identity.')
   el(root,'p',d.assets?'New mints · '+(d.assets.join(', ')||'None'):'Asset comparison unavailable without two complete snapshots.')
   const graph=el(root,'div','','box')
   el(graph,'small','Peer links · signature counts A → B')
   for(const x of d.links){
    const edge=el(graph,'button',x.id.slice(0,8)+'…　'+x.from+' → '+x.to,'trace')
    edge.classList.add(x.from?'old':'pulse')
    edge.onclick=()=>{const row=document.getElementById('peer-'+x.id);row.open=true;row.scrollIntoView()}
   }
   for(const [title,items] of [['Counterparties',d.links],['Invoked programs',d.programs]]){
    el(root,'h3',title)
    for(const x of items){
     const row=el(root,'details','','row')
     if(title==='Counterparties')row.id='peer-'+x.id;el(row,'summary',(x.from?x.to?'Shared':'Only A':'New in B')+' · '+x.from+' → '+x.to+'　'+x.id,x.from?'':'pulse')
     for(const [k,sigs] of [['A',x.previous],['B',x.current]])for(const sig of sigs){
      if(!/^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(sig))continue
      const a=el(row,'a',k+' · '+sig.slice(0,16)+'… ↗','trace')
      a.href='https://explorer.solana.com/tx/'+sig;a.target='_blank';a.rel='noreferrer'
     }
    }
   }
  }catch(e){root.textContent='Comparison unavailable. '+e.message}
 }
 $('#sample').onclick=()=>show(['/mainnet.json','/window.json'])
 if(location.hash==='#replay')$('#sample').click()
 $('#diff').onsubmit=e=>{e.preventDefault();show([$('#before').files[0],$('#after').files[0]])}
}
if($('#status'))fetch('/checksums.txt').then(r=>{$('#status').textContent=r.ok?'Local site reachable · RPC not probed':'Site check failed'}).catch(()=>$('#status').textContent='Offline')
