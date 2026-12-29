import {compare,cost} from '../src/diff.js'
import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
const load=k=>JSON.parse(readFileSync('examples/'+k+'.json'))
const a=load('mainnet'),b=load('window')
test('diff ignores saved reports',()=>assert.equal(compare({...a,report:{}},b).shared,1))
test('new peers',()=>assert.equal(compare(a,b).links.filter(x=>!x.from).length,1))
test('repeated',()=>assert.equal(compare(a,b).newRepeated.length,2))
test('different addresses',()=>assert.throws(()=>compare(a,{...b,address:'bad'})))
test('missing assets unknown',()=>assert.equal(compare(a,b).assets,null))
test('new assets dedup',()=>{const t={mint:'SOL',amount:'3'};assert.deepEqual(compare({...a,assets:[]},{...b,assets:[t,t]}).assets,['SOL'])})
test('cost',()=>assert.equal(cost(100,20,1,0,100).monthly,72))
test('zero price',()=>assert.equal(cost(10,100,0,10,0).days,null))
test('negative cost',()=>assert.throws(()=>cost(1,20,-1,0,0)))