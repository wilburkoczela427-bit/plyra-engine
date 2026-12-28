import test from 'node:test'
import assert from 'node:assert/strict'
import {analyze,valid} from '../src/engine.js'
import {readFileSync} from 'node:fs'
const input=JSON.parse(readFileSync('examples/mainnet.json'))
test('public evidence',()=>{const r=analyze(input);assert.equal(r.parsed,1);assert.ok(r.links.length);assert.ok(r.programs.length)})
test('invalid key',()=>assert.ok(!valid('z'.repeat(44))))
test('coverage',()=>assert.equal(analyze({...input,rows:[{}, {status:'failed'}, {tx:{}}]}).parsed,0))
test('distinct signatures',()=>{
 const b=structuredClone(input.rows[0]);b.sig=b.tx.transaction.signatures[0]='other'
 assert.ok(analyze({...input,rows:[...input.rows,b]}).repeated)
 b.tx.meta.err={}
 assert.equal(analyze({...input,rows:[...input.rows,b]}).repeated,0)
})