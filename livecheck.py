"""Run with a pinned signed package in the isolated public runner."""
import hashlib, json, subprocess, tempfile, urllib.request, zipfile, sys
from pathlib import Path
manifest=json.loads(Path("acceptance/manifest.json").read_bytes())
url="https://plyra.fun/"
assert urllib.request.urlopen(url+"manifest.json",timeout=15).read()==Path("acceptance/manifest.json").read_bytes()
kit='plyra-reproduction-kit-1.6.0.zip'
with tempfile.TemporaryDirectory() as td:
    data=urllib.request.urlopen(url+kit,timeout=20).read()
    assert hashlib.sha256(data).hexdigest()==manifest["sha256"][kit]
    archive=Path(td)/kit
    archive.write_bytes(data)
    with zipfile.ZipFile(archive) as z:
        z.extractall(td)
    assert json.loads((Path(td)/'kit.json').read_bytes())['commit']==manifest['engineCommit']
    cmd=[sys.executable,'-B','verify.py']
    output=subprocess.check_output(cmd+['--offline'],cwd=td)
    assert hashlib.sha256(output).hexdigest()==manifest['sha256']['replay-output.json']
    print(output.decode())
    for rpc in ['https://solana-rpc.publicnode.com','https://api.mainnet-beta.solana.com']:
        r=subprocess.run(cmd+['--rpc',rpc],cwd=td)
        if r.returncode==0:
            print("::notice::Selected finalized fields matched via "+rpc)
            break
        if r.returncode!=2:raise ValueError('RPC disagreement')
    else:print("::warning::No independent RPC response available. Offline only.")
    fixture=Path(td)/'examples/mainnet.json'
    fixture.write_bytes(fixture.read_bytes().replace(b'586662627343',b'586662627344'))
    bad=subprocess.run(cmd+['--offline'],capture_output=True,cwd=td)
    assert bad.returncode and b"File mismatch: examples/mainnet.json" in bad.stderr
    print("::notice::Public release ZIP replayed and changed input rejected.")

