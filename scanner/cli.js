import {readFileSync} from 'node:fs'
import {analyzeExposure,verify,pack,recheck,simulate} from './scanner.js'
import {benchmark} from './benchmark.js'
const [, ,cmd,path,extra]=process.argv
const load=p=>JSON.parse(readFileSync(p,'utf8'))
const file=load(path||'window.json')
let out
if(cmd==='scan')out=await pack(file,'local file')
else if(cmd==='verify')out=(await verify(file)).observed
else if(cmd==='simulate')out=simulate(file,extra||'widen',{peer:analyzeExposure(file).report.links[0]?.id})
else if(cmd==='bench')out=benchmark(file,load('tasks.json'))
else if(cmd==='rpc'){
 const {input}=await verify(file)
 const url=new URL(extra)
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw Error('Use a public HTTPS RPC with no credentials')
 out=await recheck(input,async sig=>{
  const r=await fetch(url,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:1,jsonrpc:'2.0',method:'getTransaction',params:[sig,{encoding:'jsonParsed',commitment:'finalized',maxSupportedTransactionVersion:1}]}),signal:AbortSignal.timeout(12000)})
  if(!r.ok)throw Error('HTTP '+r.status)
  return (await r.json()).result
 })
 if(!out.length||out.some(x=>x.result!=='match'))process.exitCode=2
}else throw Error('Commands: scan | verify | simulate | bench | rpc')
console.log(JSON.stringify(out,null,2))
