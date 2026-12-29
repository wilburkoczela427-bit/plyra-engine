import serve,json,unittest
from unittest.mock import patch
class Policy(unittest.TestCase):
 def call(self,method,params):
  h=object.__new__(serve.Handler)
  from io import BytesIO
  from email.message import Message
  h.command='POST'; h.headers=Message()
  body=json.dumps(dict(method=method,params=params)).encode()
  h.headers['Content-Type']='application/json';h.headers['Content-Length']=str(len(body));h.rfile=BytesIO(body)
  return h.api(serve.urlsplit('/api/rpc'))
 def test_policy(self):
  key='1'*32
  with patch('serve.remote',return_value=b'{}') as mock:
   for m,p in [('sendTransaction',[key]),('getBalance',['bad']),('getSignaturesForAddress',[key,{'limit':101}]),('getBalance',['1'*5000]),('getTokenAccountsByOwner',[key,{'programId':'no'}])]:
    with self.assertRaises(ValueError):self.call(m,p)
   mock.assert_not_called()
   for n in [1,10,20,50,100]:
    self.call('getSignaturesForAddress',[key,{'limit':n}])
    self.assertEqual(json.loads(mock.call_args.args[1])['params'][1]['limit'],n)
 def test_unavailable(self):
  with patch('serve.remote',side_effect=OSError):
   with self.assertRaises(OSError):self.call('getBalance',['1'*32])
if __name__=='__main__':unittest.main()