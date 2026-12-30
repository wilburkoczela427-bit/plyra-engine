import {analyze,valid,version} from './engine.js'
export const sdk='1.8.0', commit='6a177a868a957d1f94dd7060c36cb21d9eca2958'
export const rules={network:'mainnet-beta',format:'jsonParsed',commitment:'finalized',maxSupportedTransactionVersion:1,recurrence:2,limit:100,peer:'endpoint per distinct successful signature; direct or unambiguous token owner',scope:'system/SPL explicit transfers including inner calls'}
const sigPattern=/^[1-9A-HJ-NP-Za-km-z]{64,88}$/
function check(ok,msg){if(!ok)throw Error(msg)}
export function analyzeExposure(input){
 check(input && typeof input.address==='string' && valid(input.address)&&Array.isArray(input.rows)&&input.rows.length<=100,'Expected a Solana key and at most 100 rows')
 for(const row of input.rows){
  check(typeof row?.sig==='string'&&sigPattern.test(row.sig),'Invalid signature')
  check(row.status==null||['failed','unsupported','unavailable','missing','rate limited','pending'].includes(row.status),'Unexpected status')
  if(row.tx)check(row.tx.transaction?.signatures?.[0]===row.sig,'Transaction signature mismatch')
 }
 check(input.assets==null||Array.isArray(input.assets)&&input.assets.every(a=>a&&(a.mint==='SOL'||valid(a.mint))&&/^\d+$/.test(a.amount)&&Number.isInteger(a.decimals)&&a.decimals>=0&&a.decimals<=255),'Invalid balance list')
 check(input.gaps==null||Array.isArray(input.gaps)&&input.gaps.every(g=>typeof g==='string'),'Invalid gaps')
 const r=analyze(input)
 const observed={parsed:r.parsed,total:r.total,peers:r.links.length,recurring:r.repeated,programs:r.programs.length,timed:r.metrics.timed,assets:r.assets?.filter(a=>BigInt(a.amount)>0n).length??null}
 const inferred=[]
 if(r.repeated)inferred.push('Repeated endpoints may make separate payments easier to link. They may also be shared services.')
 if(r.metrics.timed>=2)inferred.push('Timestamps can suggest when this account was active, including automated activity.')
 if(!inferred.length)inferred.push('Insufficient evidence here to infer a recurring relationship or a routine.')
 const missing=r.evidence.filter(e=>e.status!=='parsed').map(({sig,status})=>({sig,status}))
 const unknown=['Owner identity, intent and activity outside this window.',...r.gaps]
 if(missing.length)unknown.push(missing.length+' records were excluded. More links may exist.')
 if(!r.assets)unknown.push('Current balances were not included.')
 return {observed,inferred,unknown,missing,report:r}
}
export function simulate(input,action,options={}){
 const r=analyzeExposure(input).report
 const counts=r=>({peers:r.links.length,recurring:r.repeated,programs:r.programs.length,parsed:r.parsed})
 let before=counts(r),after={...before},detail
 if(action==='widen'){
  const n=Number(options.n??1)
  check(Number.isInteger(n)&&n>=1&&n<r.total,'A wider window requires more records')
  before=counts(analyze({...input,rows:input.rows.slice(0,n)}))
  detail='First '+n+' supplied records versus all '+r.total+'. A longer window may reveal older links.'
 }else{
  if(action==='repeat'){
   const link=r.links.find(x=>x.id===options.peer)
   check(link,'Select a known endpoint')
   if(link.count===1)after.recurring++
   detail=link.count+' → '+(link.count+1)+' distinct signatures with this endpoint.'
  }else if(action==='program'){
   after.programs++;detail='One previously unseen program, no supported transfer.'
  }else{
   check(['send','receive'].includes(action),'Unknown scenario')
   after.peers++
   detail=(action==='send'?'Outbound':'Inbound')+' transfer with one unseen endpoint. One signature does not establish recurrence.'
  }
  after.parsed++
  detail+=' Assume one more successful record and no other changes. No rolling eviction.'
 }
 return {before,after,detail}
}
export function canonical(x){
 if(x===null||typeof x!=='object')return JSON.stringify(x)
 return Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).filter(k=>x[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}'
}
export async function hash(x){
 const data=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(x)))
 return Array.from(new Uint8Array(data),n=>n.toString(16).padStart(2,'0')).join('')
}
export async function pack(input,source,created=new Date().toISOString()){
 const payload=JSON.parse(JSON.stringify(input))
 const analysis=analyzeExposure(payload)
 const record={format:'plyra-exposure/1',sdk,engine:version,commit,rules,source,created,input:payload,inputSHA256:await hash(payload),...analysis}
 return {...record,sha256:await hash(record)}
}
export async function verify(bundle){
 check(bundle?.format==='plyra-exposure/1'&&typeof bundle.source==='string'&&typeof bundle.created==='string','Expected an Exposure Scanner export')
 const expected=await pack(bundle.input,bundle.source,bundle.created)
 check(canonical(expected)===canonical(bundle),'Mismatch in input, settings, digest or derived report')
 return expected
}
export async function recheck(input,lookup,progress=()=>{}){
 const checks=[]
 for(const {sig,tx} of input.rows){
  let result='unavailable',expected=tx?await hash(tx):null,actual=null
  try{
   const live=await lookup(sig)
   if(live){actual=await hash(live);result=expected?(actual===expected?'match':'different'):'no snapshot'}
  }catch(e){if(e.name==='AbortError')throw e;result=String(e.message).includes('429')?'rate limited':'unavailable'}
  checks.push({sig,result,expected,actual})
  progress(checks)
 }
 return checks
}
