import test from 'node:test'
import assert from 'node:assert/strict'
import {analyze} from '../src/engine.js'
import {readFileSync} from 'node:fs'
const sample=()=>JSON.parse(readFileSync('examples/mainnet.json'))
const fixture=()=>JSON.parse(readFileSync('examples/window.json'))
const input=sample()
function ownerCase(conflict=false){
 const x=sample(),t=x.rows[0].tx,m=t.transaction.message
 const i=m.accountKeys.findIndex(k=>k.pubkey===x.address)
 const owner=t.meta.preTokenBalances.find(b=>b.accountIndex===i).owner
 x.address=owner
 if(conflict)t.meta.postTokenBalances.find(b=>b.accountIndex===i).owner=m.accountKeys[0].pubkey===owner?m.accountKeys[1].pubkey:m.accountKeys[0].pubkey
 return x
}
test('historical repeat peers',()=>assert.equal(analyze(fixture()).repeated,2))
test('owner evidence',()=>assert.ok(analyze(ownerCase()).evidence[0].transfers.some(x=>x.source===input.address&&x.basis==='token owner metadata')))
test('conflicting owners excluded',()=>assert.ok(!analyze(ownerCase(true)).evidence[0].transfers.some(x=>x.source===input.address)))
test('duplicate signature ignored',()=>assert.equal(analyze({...input,rows:[...input.rows,...input.rows]}).parsed,1))
test('missing timestamp',()=>{const x=sample();x.rows[0].tx.blockTime=null;assert.equal(analyze(x).metrics.peakShare,null)})
test('empty sample',()=>assert.equal(analyze({...input,rows:[]}).metrics.concentration,null))
test('one peer',()=>assert.equal(analyze(input).metrics.concentration,1))
test('one time bin',()=>assert.equal(analyze(input).metrics.peakShare,1))
test('limit',()=>assert.throws(()=>analyze({...input,rows:Array(101).fill({})})))
test('rate limit',()=>assert.equal(analyze({...input,rows:[{status:'rate limited'}]}).parsed,0))
test('bad signature',()=>{const x=sample();x.rows[0].sig='bad';assert.equal(analyze(x).parsed,0)})
test('inner instructions contribute',()=>{const x=sample();const a=analyze(x);x.rows[0].tx.meta.innerInstructions=[];assert.ok(analyze(x).metrics.instructions<a.metrics.instructions)})
test('failed envelope never contributes',()=>{const x=sample();x.rows[0].tx.meta.err={};assert.equal(analyze(x).links.length,0)})
test('multi-transfer same signature',()=>{const x=sample(),g=x.rows[0].tx.meta.innerInstructions;g.push(...g);assert.equal(analyze(x).repeated,0)})
test('SOL transfer and self edge',()=>{
 const x=sample(),m=x.rows[0].tx.transaction.message
 x.rows[0].tx.meta.innerInstructions=[]
 m.instructions=[x.address,m.accountKeys[0].pubkey].map(destination=>({program:'system',parsed:{type:'transfer',info:{source:x.address,destination,lamports:100}}}))
 assert.equal(analyze(x).evidence[0].transfers.length,1)
})