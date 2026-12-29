"""Plyra loopback static server and constrained read-only API gateway."""
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlsplit,parse_qs,urlencode
from urllib.request import Request,urlopen
from urllib.error import HTTPError
from pathlib import Path
import json,re,os,mimetypes,time,threading
port=os.getenv('PORT','4191')

rpc=os.getenv('SOLANA_RPC_URL','https://api.mainnet-beta.solana.com')
key=os.getenv('JUP_API_KEY')
cache={}
locks=[threading.Lock() for _ in range(64)]
def market(url,ttl):
 with locks[hash(url)%64]:
  now=time.monotonic()
  cached=cache.get(url)
  if cached and cached[0]>now:return cached[1]
  for delay in (0,1.2,2.5):
   time.sleep(delay)
   try:
    result=remote(url)
    if len(cache)>128:cache.clear()
    cache[url]=(time.monotonic()+ttl,result)
    return result
   except HTTPError as e:
    if e.code!=429 or delay==2.5:raise

limit=threading.BoundedSemaphore(10)
def mint(x):
 return isinstance(x,str) and re.fullmatch('[1-9A-HJ-NP-Za-km-z]{32,44}',x)
def ensure(ok):
 if not ok: raise ValueError()
def remote(url,body=None):
 headers={'Accept':'application/json','User-Agent':'Plyra/1.6.0'}
 if body: headers['Content-Type']='application/json'
 elif key: headers['x-api-key']=key
 with urlopen(Request(url,data=body,headers=headers),timeout=12) as r:
  raw=r.read(16000001)
  ensure(len(raw)<=16000000)
  obj=json.loads(raw)
  if isinstance(obj,dict) and obj.get('transaction'):raise ValueError()
  return raw
if urlsplit(rpc).scheme!='https':raise ValueError('HTTPS required')
class Handler(BaseHTTPRequestHandler):
 timeout=15
 def log_message(self,*a):pass
 def send(self,code,b,typ='application/json'):
  self.send_response(code)
  extra="connect-src 'self' https:; " if urlsplit(self.path).path=='/verify.html' else ''
  for k,v in [('Content-Type',typ),('Content-Length',str(len(b))),('Cache-Control','no-store'),('X-Content-Type-Options','nosniff'),('X-Frame-Options','DENY'),('Referrer-Policy','no-referrer'),('Content-Security-Policy',extra+"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")]: self.send_header(k,v)
  self.end_headers()
  if self.command!='HEAD':self.wfile.write(b)
 def do_GET(self):
  try:
   ensure(self.headers.get('Host') in ['127.0.0.1:'+port,'localhost:'+port])
   u=urlsplit(self.path)
   if u.path=='/healthz':return self.send(200,b'{"ok":true}')
   if not u.path.startswith('/api/'):return self.send(404,b'{}')
   ensure((self.command=='POST' and u.path=='/api/rpc') or (self.command=='GET' and u.path!='/api/rpc'))
   ensure(self.headers.get('Sec-Fetch-Site','same-origin') in ['same-origin','none'])
   if not limit.acquire(False):return self.send(429,b'{}')
   try:raw=self.api(u)
   finally:limit.release()
   self.send(200,raw)
  except HTTPError as e:self.send(e.code,b'{"error":"Upstream request failed"}')
  except (ValueError,KeyError,IndexError,TypeError,FileNotFoundError):self.send(400,b'{"error":"Invalid request"}')
  except (OSError,RecursionError):self.send(502,b'{"error":"Data source unavailable"}')
 do_HEAD=do_GET
 do_POST=do_GET
 def api(self,u):
  if u.path=='/api/rpc':
   ensure(self.command=='POST' and self.headers.get_content_type()=='application/json')
   n=int(self.headers['Content-Length']);ensure(0<n<4096)
   data=json.loads(self.rfile.read(n));ensure(isinstance(data,dict));method=data['method'];params=data['params']
   if method=='getTransaction':
    ensure(isinstance(params,list) and isinstance(params[0],str) and re.fullmatch('[1-9A-HJ-NP-Za-km-z]{64,88}',params[0]))
    return remote(rpc,json.dumps(dict(jsonrpc='2.0',id=1,method=method,params=[params[0],{'encoding':'jsonParsed','maxSupportedTransactionVersion':1}])).encode())
   ensure(method in ['getBalance','getTokenAccountsByOwner','getSignaturesForAddress'] and isinstance(params,list) and mint(params[0]))
   if method=='getTokenAccountsByOwner':
    pid=params[1]['programId']
    ensure(pid in ('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA','TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'))
    params=[params[0],{'programId':pid},{'encoding':'jsonParsed'}]
   elif method=='getSignaturesForAddress':
    size=params[1]['limit'] if len(params)>1 and isinstance(params[1],dict) and 'limit' in params[1] else 20
    ensure(type(size)==int and size in (1,10,20,50,100))
    params=[params[0],{'limit':size}]
   else:params=[params[0]]
   return remote(rpc,json.dumps(dict(jsonrpc='2.0',id=1,method=method,params=params)).encode())
  q={k:v[0] for k,v in parse_qs(u.query).items()}
  if u.path=='/api/swap/v2/order':
   ensure(set(q)<={'inputMint','outputMint','amount','slippageBps'} and mint(q['inputMint']) and mint(q['outputMint']) and 0<int(q['amount'])<2**64 and 0<=int(q.get('slippageBps','50'))<=1000)
   ttl=3
  else:
   param={'/api/tokens/v2/search':'query','/api/price/v3':'ids'}[u.path]
   values=q[param].split(',')
   ensure(set(q)=={param} and len(values)<=50 and all(mint(x) for x in values))
   ttl=25
  url='https://api.jup.ag'+u.path[4:]+'?'+urlencode(q)
  return market(url,ttl)
if __name__=='__main__':ThreadingHTTPServer(('127.0.0.1',int(port)),Handler).serve_forever()
