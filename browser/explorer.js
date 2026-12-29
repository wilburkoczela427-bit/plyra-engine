import {valid,analyze} from './engine.js'
import {snapshots} from './snapshots.js'
const $=id=>document.getElementById(id),short=s=>s.slice(0,6)+'…'+s.slice(-5)
function make(parent,tag,text,cls=''){
 const el=document.createElement(tag);el.textContent=text;el.className=cls;parent.append(el);return el
}
let requests=0,bytes=0,retries=0,failures=0
async function rpc(method,...params){
 for(let attempt=0;;attempt++){
  requests++;if(attempt)retries++
  try{return await request(method,...params)}
  catch(e){
   failures++
   if(/429/.test(e.message))slow=true
   if(controller.signal.aborted||attempt>=2||!/(429|50[234]|Timeout|fetch)/i.test(e.message))throw e
   $('state').textContent='Provider busy · retry '+(attempt+1)+' / 2'
   await new Promise(resolve=>setTimeout(resolve,1500*2**attempt))
  }
 }
}
async function request(method,...params){
 const r=await fetch('/api/rpc',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({method,params}),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])})
 const buffer=await r.arrayBuffer()
 bytes+=buffer.byteLength
 if(!r.ok)throw Error('RPC HTTP '+r.status)
 const d=JSON.parse(new TextDecoder().decode(buffer))
 if(d.error)throw Error(d.error.code===-32015?'unsupported':'RPC '+d.error.code)
 return d.result
}
let controller,slow=false
const memo=new Map()
async function live(address){
 const assets=[],gaps=[],at=new Date().toISOString(),start=performance.now()
 requests=bytes=retries=failures=0;slow=false
 const aux=async(method,...args)=>{
  try{return await rpc(method,address,...args)}catch{return null}
 }
 const initial=Promise.all([aux('getBalance'),...['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA','TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'].map(programId=>aux('getTokenAccountsByOwner',{programId}))])
 const sigs=await aux('getSignaturesForAddress',{limit:Number($('windowSize').value)})
 if(!sigs){await initial;throw Error('Signature history unavailable')}
 const rows=sigs.map(x=>({sig:x.signature,status:x.err?'failed':'pending'}))
 let index=0,limited=0,done=0,hits=0
 async function worker(id){
  while(index<rows.length&&!controller.signal.aborted){
   if(id&&slow)return
   const x=rows[index++]
   if(x.status==='pending'){
    if(limited>=2)x.status='rate limited'
    else try{
     if(memo.has(x.sig)){hits++;x.tx=memo.get(x.sig)}
     else x.tx=await rpc('getTransaction',x.sig)
     if(x.tx){
      memo.set(x.sig,x.tx)
      if(memo.size>100)memo.delete(memo.keys().next().value)
     }
     delete x.status;limited=0
    }catch(e){
     if(controller.signal.aborted)return
     limited=/429/.test(e.message)?limited+1:0
     x.status=limited?'rate limited':e.message==='unsupported'?'unsupported':'unavailable'
    }
   }
   done++
   const partial=analyze({address,rows})
   $('state').textContent=done+' / '+rows.length+' processed · '+partial.parsed+' parsed · '+partial.links.length+' peers · '+partial.programs.length+' programs'
   $('progress').value=done/rows.length
  }
 }
 await Promise.all([worker(0),worker(1),worker(2),worker(3),worker(4)])
 const [balance,...tokens]=await initial
 if(balance)assets.push({mint:'SOL',amount:String(balance.value),decimals:9})
 else gaps.push('SOL balance unavailable')
 for(const result of tokens){
  if(!result){gaps.push('Token accounts unavailable');continue}
  for(const item of result.value){
   const {mint,tokenAmount:{amount,decimals}}=item.account.data.parsed.info
   if(BigInt(amount)>0n)assets.push({mint,amount,decimals})
  }
 }

 controller.signal.throwIfAborted()
 return {address,rows,assets,at,gaps,requests,hits,bytes,retries,failures,elapsed:Math.round(performance.now()-start)}
}
function render(input){
 const r=analyze(input),out=$('report')
 out.replaceChildren()
 $('state').textContent=(r.at?'Snapshot · '+r.at:'Historical case · '+new Date(r.evidence[0].time*1000).toISOString()+' · '+r.total+' records')+' · Engine '+r.version
 make(out,'h2','Exposure Report')
 make(out,'code',r.address)
 const grid=make(out,'div','','stats')
 for(const [label,val] of [['Parsed',r.parsed+' / '+r.total],['Peers',r.links.length],['Repeated',r.repeated],['Programs',r.programs.length]]){
  const b=make(grid,'div','','box');make(b,'small',label);make(b,'h3',val)
 }
 make(out,'p',r.parsed?(r.repeated?'Repeated transfers can link activity across transactions. Review the matching signatures before sharing this address.':'No repeated peer in parsed records. Token accounts and their owners are separate addresses.'):'No usable transaction details. Zero counts do not establish privacy.')
 make(out,'p','Coverage counts successful transaction envelopes. Only supported explicit transfers create edges. Program calls may be indirect.')
 snapshots(out,input,make)
 disclosure(out,r,input)
 const missing=r.evidence.filter(e=>e.status!=='parsed')
 if(missing.length)make(out,'p',[...new Set(missing.map(e=>e.status))].map(s=>s+' · '+missing.filter(e=>e.status===s).length).join(' / '))
 const retryable=input.rows.filter(x=>['rate limited','unavailable'].includes(x.status)||(!x.tx&&!x.status))
 if(retryable.length&&input.at){
  const retry=make(out,'button','Retry missing records · '+retryable.length)
  retry.onclick=async()=>{
   $('controls').disabled=retry.disabled=true
   const start=performance.now()
   try{
    for(const x of retryable){
     try{x.tx=await rpc('getTransaction',x.sig);delete x.status}
     catch(e){if(/429/.test(e.message))break}
    }
    Object.assign(input,{requests,bytes,retries,failures});input.elapsed+=Math.round(performance.now()-start);render(input)
   }finally{$('controls').disabled=false;$('cancel').hidden=$('progress').hidden=true}
  }
 }
 const save=make(out,'button','Export JSON ↓','cta')
 save.onclick=()=>{
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({...input,report:r},null,2)],{type:'application/json'}));a.download='plyra.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 }
 const prev=make(out,'label',' Compare a previous export against this result')
 const upload=make(prev,'input','');upload.type='file';upload.accept='.json'
 const diff=make(out,'div','','box');diff.hidden=true
 upload.onchange=async()=>{
  if(!upload.files.length)return
  diff.hidden=false
  try{
   if(upload.files[0].size>32000000)throw Error('File too large')
   const {compare}=await import('./diff.js')
   const result=compare(JSON.parse(await upload.files[0].text()),input)
   diff.textContent='A: '+result.a.parsed+'/'+result.a.total+' · B: '+r.parsed+'/'+r.total+' · '+result.shared+' shared signatures · '+result.newRepeated.length+' newly recurring peers'
   for(const x of [...result.links,...result.programs].filter(x=>!x.from)){
    const b=make(diff,'button','New in B · '+short(x.id),'row')
    b.onclick=()=>show({id:x.id,count:x.to,signatures:x.current})
   }
   make(diff,'p','Different windows can change the result. Export this report for a full comparison in Diff.')
  }catch(e){diff.textContent=e.message}
 }
 const graph=make(out,'section','','box');graph.id='graph'
 make(graph,'small','PLYRA GRAPH / SELECT A CONNECTION')
 const focus=make(graph,'p','All signatures')
 const reset=make(graph,'button',short(r.address),'cta')
 const list=make(graph,'div','','branches')
 if(r.links.length){
  const ns='http://www.w3.org/2000/svg'
  const svg=document.createElementNS(ns,'svg')
  graph.insertBefore(svg,reset)
  const links=r.links.slice(0,8)
  svg.setAttribute('viewBox','0 0 520 340')
  svg.style='display:block;max-width:620px;margin:auto;width:100%'
  function draw(parent,tag,attrs){
   const el=document.createElementNS(ns,tag)
   for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v)
   parent.append(el);return el
  }
  function node(x,y,label,link){
   const g=draw(svg,'g',{role:'button',tabindex:0,'aria-label':link?.id||r.address,style:'cursor:pointer'})
   g.onclick=()=>show(link)
   g.onkeydown=e=>{if(e.key==='Enter')show(link)}
   if(link)draw(g,'line',{x1:260,y1:170,x2:x,y2:y,stroke:'#4ae3ad','stroke-width':Math.min(7,2+link.count)})
   draw(g,'circle',{cx:x,cy:y,r:link?15:25,fill:link?'#13bc8b':'#91ffdb',stroke:'#b3ffe1'})
   draw(g,'text',{x,y:y+43,fill:'#dafff3','text-anchor':'middle','font-size':15}).textContent=label
  }
  links.forEach((l,i)=>{const a=i*2*Math.PI/links.length;node(260+183*Math.cos(a),170+115*Math.sin(a),short(l.id),l)})
  node(260,170,'Query')
  if(r.links.length>8)make(graph,'small','Top 8 shown · all peers listed above')
 }
 const details=make(out,'section','','box');details.id='activity'
 function show(link){
  focus.textContent=link?link.id+' · '+link.count+' distinct tx':'All signatures'
  details.replaceChildren();make(details,'h3','Activity')
  for(const e of r.evidence.filter(e=>!link||link.signatures.includes(e.sig))){
   const b=make(details,'div','','row')
   const a=make(b,'a',short(e.sig)+' ↗  · '+e.status+(e.slot?' · slot '+e.slot:''));a.href='https://explorer.solana.com/tx/'+e.sig;a.target='_blank';a.rel='noreferrer';a.title=e.sig
   for(const x of e.transfers||[])make(b,'p',x.direction.toUpperCase()+' · '+x.units+' '+x.asset+' · '+x.peer+' · '+x.basis+' · '+x.source+' → '+x.destination)
  }
  if(link)details.scrollIntoView()
 }
 reset.onclick=()=>show()
 for(const peer of r.links){
  const edge=make(list,'button','━ '+short(peer.id)+'  × '+peer.count)
  edge.title=peer.id;edge.onclick=()=>show(peer)
 }
 if(!r.links.length)make(graph,'p','No supported direct transfer found.')
 show()
 if(location.hash==='#graph')graph.scrollIntoView()
 const pr=make(out,'details','','box');make(pr,'summary','Invoked programs · '+r.programs.length)
 for(const prog of r.programs)make(pr,'button',prog.id+' × '+prog.count,'row').onclick=()=>show(prog)
 const panel=make(out,'section','','box');make(panel,'h3','Asset visibility')
 make(panel,'p',r.assets?'Current account balances in base units. Review holdings before publishing your address.':'Historical transaction only. No balance snapshot.')
 for(const gap of r.gaps)make(panel,'p',gap)
 for(const x of r.assets||[])make(panel,'div',x.mint+' · '+x.amount+' / 10^'+x.decimals,'row')
}
$('cancel').onclick=()=>controller?.abort()
async function run(example){
 controller=new AbortController()
 const address=$('key').value.trim()
 if(!example&&!valid(address))return $('state').textContent='Enter a valid 32-byte Solana address.'
 $('controls').disabled=true;$('report').replaceChildren();$('state').textContent='Reading public records…'
 $('cancel').hidden=$('progress').hidden=!!example;$('progress').value=0
 try{render(example?await (await fetch(location.hash==='#window'?'/window.json':'/mainnet.json')).json():await live(address))}
 catch(e){$('state').textContent=controller.signal.aborted?'Lookup cancelled.':'Could not load records · '+e.message+'. Retry or open the historical case.'}
 finally{$('controls').disabled=false;$('cancel').hidden=$('progress').hidden=true}
}
$('lookup').onsubmit=e=>{e.preventDefault();history.replaceState(null,'',location.pathname);run(false)}
$('case').onclick=()=>{history.replaceState(null,'','#case');run(true)}
window.addEventListener('hashchange',()=>{if(location.hash==='#window'&&!$('controls').disabled)run(true)})
if(['#case','#window'].includes(location.hash))run(true)
if(/^#task-\d+$/.test(location.hash)){
 Promise.all(['/protocol.json','/frozen.json'].map(url=>fetch(url).then(r=>r.json()))).then(([data,frozen])=>{
  const task=data.tasks.find(x=>x.i===Number(location.hash.slice(6)))
  if(!task)throw Error('Unknown task')
  const input={...frozen.cases[task.i],address:task.source}
  $('key').value=input.address
  render(input)
 }).catch(()=>{$('state').textContent='Task unavailable. Please return to the study.'})
}
if(location.hash==='#case-graph')run(true).then(()=>$('graph')?.scrollIntoView())
const pending=sessionStorage.getItem('pendingKey')
if(pending){$('windowSize').value=sessionStorage.getItem('windowSize')||'20';sessionStorage.removeItem('windowSize');sessionStorage.removeItem('pendingKey');$('key').value=pending;run(false)}

function disclosure(out,r,input){
 const m=r.metrics,box=make(out,'section','','box disclose')
 make(box,'small','DISCLOSURE / WHAT IF I SHARE THIS WALLET?')
 make(box,'h3','What becomes easier to connect?')
 const compare=make(box,'div','','duo')
 for(const [title,copy] of [['Key unknown','The ledger is public. Without the key, an observer may not know which records to inspect.'],['Key shared','Anyone with this key can inspect its history. Sharing it in a profile can associate that profile with these records.']]){
  const item=make(compare,'div','','row')
  make(item,'small',title);make(item,'p',copy)
 }
 make(box,'p','Sharing changes who can find the records. It does not change on-chain visibility or establish identity.')
 const pct=n=>n==null?'—':(100*n).toFixed(1)+'%'
 const bars=make(box,'div','','duo')
 for(const [title,value] of [['Recurring peer share',pct(m.repeatShare)],['Peer concentration',m.concentration?.toFixed(3)??'—'],['Typed instructions',m.decoded+' / '+m.instructions],['Busiest UTC hour',pct(m.peakShare)]]){
  const block=make(bars,'div','','row');make(block,'small',title);make(block,'h3',value)
 }
 make(box,'p','Peer counts use distinct signatures. Instruction coverage counts RPC types, including non-transfers. Neither measure establishes safety.')
 make(box,'small','ACTIVITY BY HOUR / UTC · '+m.timed+' TIMED RECORDS')
 const chart=make(box,'div','','chart')
 m.hours.forEach((n,h)=>{
  const bar=make(chart,'i','')
  bar.style.height=(3+94*n/Math.max(1,...m.hours))+'%'
  bar.title=h+':00 UTC · '+n
 })
 make(box,'div','00　　　 06　　　 12　　　 18　　 23','ticks')
 make(box,'p',m.hours.map((n,i)=>n?String(i).padStart(2,'0')+'h × '+n:'').filter(Boolean).join('  /  ')||'No usable timestamps.')
 const times=r.evidence.filter(x=>x.status==='parsed'&&Number.isFinite(x.time)).map(x=>x.time)
 if(times.length<20||Math.max(...times)-Math.min(...times)<86400)make(box,'p','Short window. Do not infer a daily routine, timezone or location.')
 if(input.requests)make(box,'small',input.requests+' RPC attempts · '+(input.hits||0)+' reused · '+(input.elapsed/1000).toFixed(1)+' seconds')
 if(input.requests)make(box,'p',input.bytes+' response bytes · '+input.retries+' automatic retries · '+input.failures+' failed attempts ('+(100*input.failures/input.requests).toFixed(1)+'%). Counts network, HTTP and RPC errors.')
 make(box,'a',' Read metric definitions ↗').href='/research.html'
}
