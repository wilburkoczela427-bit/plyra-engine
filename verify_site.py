"""Verify static files against the signed manifest. Use from a trusted checkout."""
from pathlib import Path
import urllib.request,hashlib,json,subprocess,tempfile,re,sys
def read(name):
    if not re.fullmatch(r'[a-zA-Z0-9_./-]+',name) or '..' in name or name.startswith('/'):
        raise ValueError(name)
    url='https://plyra.fun/'+name
    with urllib.request.urlopen(url,timeout=25) as r:
        if r.geturl()!=url: raise ValueError('Unexpected redirect')
        return r.read(32000000)
def sha(b):
    return hashlib.sha256(b).hexdigest()
manifest=read('manifest.json')
with tempfile.TemporaryDirectory() as td:
    sig=Path(td)/'manifest.sig'
    sig.write_bytes(read('manifest.json.sig'))
    subprocess.run(['ssh-keygen','-Y','verify','-f','allowed_signers','-I','plyra-release','-n','plyra-manifest','-s',str(sig)],input=manifest,check=True)
m=json.loads(manifest)
if len(sys.argv)>1:
 if sha(Path(sys.argv[1]).read_bytes())!=m['sha256']['plyra-reproduction-kit-1.6.0.zip']:
  raise ValueError('Rebuilt kit differs from the signed release')
if m['engineCommit']!=subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip():raise ValueError('Checkout mismatch')
for name,h in m['sha256'].items():
    if h!=sha(read(name)):raise ValueError(name)
for name,h in m['runtime'].items():
    if sha(Path('runtime',name).read_bytes())!=h:raise ValueError(name)
for name in ['explorer.js','tools.js','verify.js','app/wallet.js','engine.js','diff.js','study.js','exposure.js','snapshots.js']:
    if sha(Path('browser' if name in ['explorer.js','tools.js','verify.js','app/wallet.js'] else 'src',name).read_bytes())!=m['sha256'][name]:raise ValueError(name)
print(len(m['sha256']),'served files verified. Runtime digests checked against repository only.')
