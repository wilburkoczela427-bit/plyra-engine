import http from 'node:http'
import https from 'node:https'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createStudy} from './study.mjs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const env=process.env
const origin=new URL(readFileSync('origin.txt','utf8').trim())
const tls=Boolean(env.TLS_KEY&&env.TLS_CERT)
const bind=env.BIND||'127.0.0.1'
if(bind!=='127.0.0.1'&&(!tls||origin.protocol!=='https:'||origin.hostname.endsWith('.invalid')))throw Error('Live origin and TLS required')
const files=new Map()
for(const line of readFileSync('public/checksums.txt','utf8').trim().split('\n')){
 const [digest,name]=line.split('  ')
 const bytes=readFileSync('public/'+name)
 if(createHash('sha256').update(bytes).digest('hex')!==digest)throw Error('Asset mismatch: '+name)
 files.set('/'+name,bytes)
}
files.set('/checksums.txt',readFileSync('public/checksums.txt'))
if(env.UNSIGNED_PREVIEW!=='1')files.set('/manifest.json.sig',readFileSync('public/manifest.json.sig'))
const study=createStudy(JSON.parse(files.get('/protocol.json')).tasks,env.STATE_DIRECTORY||'.')
const types={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',png:'image/png',json:'application/json',md:'text/markdown; charset=utf-8',xml:'application/xml',zip:'application/zip',svg:'image/svg+xml'}
const usage=new Map()
let pending=0,limited=0,failed=0
setInterval(()=>usage.clear(),60000).unref()
const quota=Number(env.RPM||240)
async function handler(req,res){
 const send=(code,data='',mime='application/json')=>{res.writeHead(code,{'Content-Type':mime});res.end(data)}
 try{
 const path=req.url.split('?')[0]
 const proxy=bind==='127.0.0.1'&&req.socket.remoteAddress==='127.0.0.1'&&req.headers['x-forwarded-proto']==='https'&&req.headers.host===origin.host
 const address=proxy?req.headers['x-real-ip']||'unknown':req.socket.remoteAddress
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'; connect-src 'self'"+(['/verify.html','/scanner.html'].includes(path)?' https:':''))
 if(tls)res.setHeader('Strict-Transport-Security','max-age=86400')
 if(![origin.host,...(bind==='127.0.0.1'?['localhost:'+req.socket.localPort,'127.0.0.1:'+req.socket.localPort]:[])].includes(req.headers.host))return send(400)
 if(path==='/healthz')return send(200,JSON.stringify({version:'1.6.0',ok:true}))
 const ready=path==='/readyz'
 if(!ready&&!path.startsWith('/api/')){
  if(!['GET','HEAD'].includes(req.method))return send(405)
  if(['/verify','/diff','/proof','/case','/study'].includes(path)){res.setHeader('Location',path+'.html');return send(308)}
  if(path==='/app'){res.setHeader('Location','/app/');return send(308)}
  const key=path==='/'||path==='/app/'?path+'index.html':path
  if(!files.has(key))return send(404)
  return send(200,files.get(key),types[key.split('.').pop()]||'text/plain; charset=utf-8')
 }
 if(path==='/api/study'&&req.method==='GET')return send(200,JSON.stringify(study('GET')))
 if(req.method!==(['/api/rpc','/api/study'].includes(path)?'POST':'GET'))return send(405)
 if(!['same-origin','none',undefined].includes(req.headers['sec-fetch-site']))return send(403)
 if(req.headers.origin&&req.headers.origin!==((tls||proxy)?'https':'http')+'://'+req.headers.host)return send(403)
 if(!usage.has(address)&&usage.size>=10000)return send(429)
 usage.set(address,(usage.get(address)||0)+1)
 if(usage.get(address)>quota||pending>=10){limited++;res.setHeader('Retry-After','15');return send(429,'{}')}
 let body=''
 if(req.method==='POST'){
  if(!req.headers['content-type']?.startsWith('application/json'))return send(415)
  const chunks=[];let n=0
  for await(const chunk of req){n+=chunk.length;if(n>=4096)return send(413);chunks.push(chunk)}
  body=Buffer.concat(chunks)
 }
 pending++
 try{
  if(path==='/api/study'){
   if(req.headers.origin!==((tls||proxy)?'https':'http')+'://'+req.headers.host)return send(403)
   try{return send(200,JSON.stringify(study('POST',JSON.parse(body),address)))}
   catch(e){return send(e.code?503:400,JSON.stringify({error:e.message.startsWith('Please wait')?e.message:'Step unavailable. Reload to restart.'}))}
  }
  const upstream=await fetch('http://127.0.0.1:'+Number(env.GATEWAY_PORT||4191)+(ready?'/healthz':req.url),{method:req.method,body:body||undefined,headers:{'content-type':'application/json'},redirect:'error',signal:AbortSignal.timeout(16000)})
  const data=Buffer.from(await upstream.arrayBuffer())
  if(upstream.status>=500)failed++
  send(upstream.status,data)
 }finally{pending--}
 }catch{failed++;if(!res.headersSent)send(502,'{}')}
}
const options={headersTimeout:8000,requestTimeout:15000}
const server=tls?https.createServer({...options,key:readFileSync(env.TLS_KEY),cert:readFileSync(env.TLS_CERT),minVersion:'TLSv1.2'},handler):http.createServer(options,handler)
server.maxConnections=256
server.on('connection',s=>s.setTimeout(20000,()=>s.destroy()))
server.listen(Number(env.EDGE_PORT||4190),bind)
setInterval(()=>console.log(JSON.stringify({pending,limited,failed})),60000).unref()
process.on('SIGTERM',()=>server.close())
