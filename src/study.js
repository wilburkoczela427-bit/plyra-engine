const $=id=>document.getElementById(id)
let pair,step=0,timer,pending=false
const say=s=>$('notice').textContent=s
function totals(s){
 const n=s.Plyra.pairs
 $('totals').textContent=s.submitted+' submissions · '+s.excluded+' excluded · '+n+' eligible pairs. '+(n?['Plyra','Explorer'].map(k=>k+' first '+s.orders[k]+' · '+s[k].correct+'/'+n+' fully correct · '+s[k].timeout+' stopped · '+(s[k].seconds/n).toFixed(1)+'s mean incl. stops').join(' / '):'No results to compare.')
}
async function call(action,fields={}){
 const r=await fetch('/api/study',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:pair?.token,action,...fields})})
 if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'Study unavailable. Try later.')
 return r.json()
}
function bind(id,fn){$(id).onclick=async()=>{
 if(pending)return
 pending=true;$(id).disabled=true
 try{await fn()}catch(e){say(e.message)}finally{pending=false;$(id).disabled=false}
}}
const tool=()=>pair.order[step]
function next(){
 $('begin').hidden=false
 $('begin').textContent='Start '+tool()+' · '+(step+1)+' of 2'
 $('assignment').textContent='Outgoing transferChecked from '+pair.source+' · '+pair.sig
 say('Open the assigned lookup when the timer starts. Return here to record the answer.')
}
bind('start',async()=>{pair=await call('start');$('start').hidden=true;next()})
bind('begin',async()=>{
 await call('begin')
 $('begin').hidden=true;$('attempt').hidden=false
 const link=$('tool')
 link.href=tool()==='Explorer'?'https://explorer.solana.com/tx/'+pair.sig:'/explorer.html#task-'+pair.i
 link.textContent='Open '+tool()+' ↗'
 const until=Date.now()+180000
 say('180 seconds left')
 timer=setInterval(()=>{
  const left=Math.max(0,Math.ceil((until-Date.now())/1000))
  say(left+' seconds left')
  if(!left&&!pending){clearInterval(timer);$('stopTask').click()}
 },500)
})
async function finish(stop){
 const fields=['suffix','quantity','outer'].map($)
 const r=await call('finish',{stop,answers:fields.map(x=>x.value.trim())})
 clearInterval(timer);fields.forEach(x=>x.value='')
 $('attempt').hidden=true
 step++
 if(!r.done)return next()
 say(r.runs.map((x,i)=>pair.order[i]+' · '+x.points+'/3 in '+x.seconds+'s'+(x.timeout?' (stopped)':'')).join(' / '))
 $('share').hidden=false
}
bind('finish',()=>finish(false))
bind('stopTask',()=>finish(true))
bind('sendPair',async()=>{
 if(!$('consent').checked)throw Error('Check the consent box to submit.')
 totals(await call('submit',{consent:true,excluded:$('prior').checked}))
 $('share').hidden=true;say('Submitted. Thank you.')
})
fetch('/api/study').then(r=>r.json()).then(totals).catch(()=>{$('totals').textContent='Aggregate unavailable.'})
