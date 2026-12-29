const $=id=>document.getElementById(id)
let controller,report=[]
function parse(text){
 return JSON.parse(text,(k,v,ctx)=>typeof v==='number'&&Number.isInteger(v)&&!Number.isSafeInteger(v)?(ctx?.source??(()=>{throw Error('Precision unsupported')})()):v)
}
function compare(a,b,path='',diff=[]){
 if(a===b||diff.length>=12)return diff
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b)){diff.push(path);return diff}
 for(const key of new Set([...Object.keys(a),...Object.keys(b)]))compare(a[key],b[key],path+'.'+key,diff)
 return diff
}
$('stop').onclick=()=>controller?.abort()
$('endpoint').onchange=()=>{$('custom').hidden=$('endpoint').value!=='custom'}
$('run').onclick=async()=>{
 const mode=$('endpoint').value,scope=$('scope').value
 let url='/api/rpc'
 if(mode!=='gateway'){
  try{
   const u=new URL(mode==='custom'?$('custom').value:'https://api.mainnet-beta.solana.com')
   if(u.protocol!=='https:'||u.username||u.password)throw Error()
   url=u.href
  }catch{return $('msg').textContent='Use a public HTTPS endpoint without credentials.'}
 }
 report=[];$('rows').replaceChildren();$('run').disabled=true;$('stop').hidden=false;$('export').hidden=true
 controller=new AbortController()
 try{
  const read=async path=>parse(await (await fetch(path)).text())
  const input=(await read('/window.json')).rows
  if(scope==='all')input.push(...(await read('/frozen.json')).cases.flatMap(x=>x.rows))
  const unique=new Map(input.map(x=>[x.sig,x.tx]))
  for(const [sig,expected] of unique){
   if(controller.signal.aborted)break
   $('msg').textContent='Checking '+(report.length+1)+' / '+unique.size
   const record={sig,mode,utc:new Date().toISOString(),slot:expected.slot,status:'unavailable'}
   try{
    const response=await fetch(url,{method:'POST',credentials:'omit',redirect:'error',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(16000)]),headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'getTransaction',params:[sig,{encoding:'jsonParsed',commitment:'finalized',maxSupportedTransactionVersion:1}]})})
    if(!response.ok)throw Error('HTTP '+response.status)
    const actual=parse(await response.text()).result
    if(actual){
     record.differences=compare(expected,actual)
     record.status=record.differences.length?'different':'matched'
    }
   }catch(e){if(controller.signal.aborted)break;record.reason=e.message}
   report.push(record)
   const a=document.createElement('a');a.className='trace';a.href='https://explorer.solana.com/tx/'+sig;a.target='_blank';a.rel='noreferrer'
   a.textContent=record.status+' · '+record.slot+' · '+sig.slice(0,12)+'… '+(record.differences?.join(', ')||record.reason||'')
   $('rows').append(a)
   await new Promise(r=>setTimeout(r,450))
  }
  $('msg').textContent=(controller.signal.aborted?'Stopped · ':'')+report.length+'/'+unique.size+' checked · '+['matched','different','unavailable'].map(s=>report.filter(x=>x.status===s).length+' '+s).join(' · ')
 }catch(e){$('msg').textContent=e.message}
 finally{$('stop').hidden=true;$('run').disabled=false;$('export').hidden=!report.length}
}
$('export').onclick=()=>{
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));a.download='verification.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}