import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {analyze} from '../src/engine.js'
const load=name=>JSON.parse(readFileSync('examples/'+name+'.json'))
const cases=load('frozen').cases,answers=load('reference')
test('direct, owner and exclusion reference over all frozen rows',()=>{
 assert.equal(cases.length,answers.length)
 cases.forEach((c,i)=>{
  const r=analyze(c).evidence[0]
  assert.equal(r.sig,answers[i].sig)
  assert.deepEqual(r.transfers.map(t=>[t.source,t.destination,t.basis]).sort(),answers[i].expected)
 })
})
test('same owner on both endpoints creates no external peer',()=>{
 const c=load('mainnet'),t=c.rows[0].tx
 c.address=t.transaction.message.accountKeys[0].pubkey
 for(const b of [...t.meta.preTokenBalances,...t.meta.postTokenBalances])b.owner=c.address
 const keys=t.transaction.message.accountKeys
 assert.ok(!analyze(c).evidence[0].transfers.some(x=>x.source===keys[1].pubkey&&x.destination===keys[4].pubkey))
})
test('co-occurrence without transfer',()=>{
 const c=load('mainnet'),t=c.rows[0].tx
 t.meta.innerInstructions=[]
 t.transaction.message.instructions=[{programId:c.address}]
 assert.equal(analyze(c).links.length,0)
})
