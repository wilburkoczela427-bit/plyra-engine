"""Independent transaction-local reference. No engine imports, no external identity labels."""
from pathlib import Path
import json
def reference(c):
 key=c['address']
 row=c['rows'][0]
 tx=row['tx'];m=tx['transaction']['message'];meta=tx['meta']
 keys=[x['pubkey'] for x in m['accountKeys']]
 ownership={}
 for side in ('preTokenBalances','postTokenBalances'):
  for b in meta.get(side,[]):
   ownership.setdefault(keys[b['accountIndex']],set()).add(b.get('owner'))
 mine={k for k,v in ownership.items() if v=={key}}
 positive=[];excluded=[]
 for g in [m]+meta['innerInstructions']:
  for ix in g['instructions']:
   p=ix.get('parsed',{})
   if p.get('type') not in ['transfer','transferChecked']:continue
   a=p['info']['source'];b=p['info']['destination']
   if a==b or meta['err']:excluded.append([a,b]);continue
   if key in (a,b):basis='direct'
   elif ix['program']!='system' and len({a,b}&mine)==1:basis='token owner metadata'
   else:excluded.append([a,b]);continue
   positive.append([a,b,basis])
 return dict(address=key,sig=row['sig'],expected=sorted(positive),excluded=excluded)
cases=json.loads((Path(__file__).parent/'examples/frozen.json').read_text())['cases']
print(json.dumps(list(map(reference,cases)),indent=2))