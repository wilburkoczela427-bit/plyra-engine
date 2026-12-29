import test from 'node:test'
import assert from 'node:assert/strict'
import {createStudy} from '../runtime/study.mjs'
import {mkdtempSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
test('no persistent results before consent, no replay, only aggregate values stored',()=>{
 const dir=mkdtempSync(join(tmpdir(),'pairs-'))
 const tasks=[{i:1,source:'source',destination:'a123456',amount:'0.3',index:2}]
 const act=createStudy(tasks,dir)
 for(const excluded of [false,true]){
  const {token}=act('POST',{action:'start'},String(excluded))
  const post=(action,fields={})=>act('POST',{token,action,...fields})
  assert.throws(()=>post('submit',{consent:true,excluded}))
  post('begin')
  assert.equal(post('finish',{answers:['123456','0.3','2']}).runs,undefined)
  post('begin')
  const r=post('finish',{stop:true})
  assert.equal(r.runs[0].points,3)
  assert.equal(r.runs[1].points,0)
  assert.throws(()=>post('submit',{consent:false,excluded}))
  const saved=post('submit',{consent:true,excluded})
  assert.equal(saved.Plyra.pairs,1)
  assert.throws(()=>post('submit',{consent:true,excluded}))
  assert.ok(!readFileSync(join(dir,'pairs-v2.json'),'utf8').includes(token))
 }
 const saved=createStudy(tasks,dir)('GET')
 assert.equal(saved.submitted,2)
 assert.equal(saved.excluded,1)
 assert.equal(saved.Plyra.correct+saved.Explorer.correct,1)
})
