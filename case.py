"""Inspect the frozen transfer or read the same signature from a finalized RPC."""
import json, os, sys, urllib.request
from pathlib import Path
from decimal import Decimal

def extract(tx, sig, account):
    if tx['transaction']['signatures'][0] != sig or tx['meta']['err'] is not None:
        raise ValueError('Wrong signature or failed transaction')
    keys = tx['transaction']['message']['accountKeys']
    group = next(g for g in tx['meta']['innerInstructions'] if g['index'] == 3)
    ix = group['instructions'][0]
    info = ix['parsed']['info']
    if (ix['programId'] != 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'
            or ix['parsed']['type'] != 'transferChecked' or info['source'] != account):
        raise ValueError('Unexpected transfer')
    value = info['tokenAmount']
    return dict(signature=sig, slot=tx['slot'], payer=keys[0]['pubkey'],
                signers=[k['pubkey'] for k in keys if k['signer']],
                source=account, destination=info['destination'], authority=info['authority'],
                mint=info['mint'], raw=value['amount'], decimals=value['decimals'],
                units=str(Decimal(value['amount']).scaleb(-value['decimals'])))

if __name__ == '__main__':
    fixture = json.loads(Path(__file__).with_name('examples').joinpath('mainnet.json').read_text())
    row = fixture['rows'][0]
    sig = row['sig']
    expected = extract(row['tx'], sig, fixture['address'])
    print(json.dumps(expected, indent=2))
    if '--live' in sys.argv:
        url = os.getenv('SOLANA_RPC_URL','https://api.mainnet-beta.solana.com')
        if not url.startswith('https://'):
            sys.exit('HTTPS required')
        body = dict(jsonrpc='2.0', id=1, method='getTransaction', params=[sig,dict(
            encoding='jsonParsed', commitment='finalized', maxSupportedTransactionVersion=1)])
        request = urllib.request.Request(url,json.dumps(body).encode(),{'Content-Type':'application/json'})
        try:
            with urllib.request.urlopen(request,timeout=15) as r:
                tx = json.load(r).get('result')
            if not tx:
                sys.exit('RPC unavailable or missing record')
            actual = extract(tx,sig,fixture['address'])
        except (OSError, KeyError, ValueError, TypeError, IndexError, StopIteration):
            sys.exit('RPC unavailable or unexpected response. Inspect the record manually.')
        if actual != expected:
            sys.exit('Different fields: '+', '.join(k for k in expected if expected[k]!=actual[k]))
        print('Selected fields match the finalized RPC response.')
