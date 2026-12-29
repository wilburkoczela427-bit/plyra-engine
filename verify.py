"""Python 3.10+ verifier. python verify.py [--live] [--nine]"""
import json,os,sys,hashlib,time,datetime,urllib.request as u
from pathlib import Path
root=Path(__file__).parent/'examples'
def digest(t):
 return hashlib.sha256(json.dumps(t,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()
def verify():
 data=json.loads((root/'window.json').read_text())['rows']
 if '--nine' not in sys.argv:
  data+=sum([x['rows'] for x in json.loads((root/'frozen.json').read_text())['cases']],[])
 seen={}
 for r in data:
  sig=r['sig'];tx=r['tx']
  assert sig==tx['transaction']['signatures'][0]
  if sig in seen:
   assert seen[sig]['expected']==digest(tx)
   continue
  row=seen[sig]=dict(signature=sig,slot=tx['slot'],expected=digest(tx),status='offline')
  if '--live' in sys.argv:
   url=os.getenv('SOLANA_RPC_URL','https://api.mainnet-beta.solana.com')
   if not url.startswith('https://'):raise ValueError('Use HTTPS')
   req=u.Request(url,json.dumps(dict(jsonrpc='2.0',id=1,method='getTransaction',params=[sig,dict(encoding='jsonParsed',maxSupportedTransactionVersion=1,commitment='finalized')])).encode(),{'Content-Type':'application/json'})
   row['status']='unavailable'
   for delay in [.6,3,6]:
    time.sleep(delay)
    try:
     with u.urlopen(req,timeout=12) as res:t=json.load(res)['result']
     if not t:continue
     row['actual']=digest(t)
     row['status']='matched' if t==tx else 'different'
     break
    except (OSError,ValueError,KeyError):pass
   row['utc']=datetime.datetime.now(datetime.timezone.utc).isoformat()
   print(len(seen),row['status'],file=sys.stderr,flush=True)
 return list(seen.values())
if __name__=='__main__':print(json.dumps(verify(),indent=2))