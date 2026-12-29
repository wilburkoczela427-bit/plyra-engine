"""Exercise the release snapshot or the public site in the runner's Chrome."""
import json, subprocess, time, urllib.request, sys, hashlib
from pathlib import Path

pages = ['index', 'reproduce', 'proof', 'contact', 'releases', 'cases', 'study', 'compare', 'economics']
root = Path("acceptance")
manifest = json.loads((root/"manifest.json").read_bytes())
online = Path("live-check").is_file()
for name in [p+'.html' for p in pages]+['intel.css','icon.png']:
    data = (root/name).read_bytes()
    assert hashlib.sha256(data).hexdigest()==manifest["sha256"][name]
    if online:
        assert urllib.request.urlopen('https://plyra.fun/'+name,timeout=15).read()==data
server = subprocess.Popen([sys.executable, '-m', 'http.server', '8138', '-b','127.0.0.1','-d',str(root)],stderr=subprocess.DEVNULL)
driver = subprocess.Popen(['chromedriver', '--port=9515'])
def call(url,body):
    data = json.dumps(body).encode()
    req = urllib.request.Request("http://127.0.0.1:9515/session"+url, data, {"Content-Type":"application/json"})
    return json.load(urllib.request.urlopen(req,timeout=38))['value']

try:
    time.sleep(1)
    session=call("",{"capabilities":{"alwaysMatch":{"browserName":"chrome","goog:chromeOptions":{"args":["--headless=new","--disable-dev-shm-usage"]}}}})["sessionId"]
    def web(path,body):
        return call("/"+session+"/"+path,body)
    for width in (360,390,1440):
        web("goog/cdp/execute",dict(cmd="Emulation.setDeviceMetricsOverride",params=dict(width=width,height=930,deviceScaleFactor=1,mobile=width<640)))
        for name in pages:
            prefix='https://plyra.fun/' if online else 'http://127.0.0.1:8138/'
            web("url",dict(url=prefix+name+'.html'))
            result=web("execute/async", dict(script="""const done=arguments[0];document.fonts.ready.then(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>done([innerWidth,document.documentElement.scrollWidth,document.styleSheets.length,document.querySelector('h1')?.innerText,document.querySelector('a[href="/reproduce.html"]')?.textContent]))))""",args=[]))
            print(width, name, result, flush=True)
            assert result[0]==width and result[1]<=width+1 and result[2] and result[3]
            if name=='index':assert result[4]
finally:
    driver.terminate()
    server.terminate()
