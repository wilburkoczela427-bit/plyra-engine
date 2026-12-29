import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {describe,markdown,standalone} from '../src/exposure.js'
const x=JSON.parse(readFileSync('examples/window.json'))
test('snapshot baseline and overlap',()=>{
 const d=describe(x,{...x,rows:x.rows.slice(-1)})
 assert.equal(d.shared,1)
 assert.ok(d.added.length>0)
 assert.ok(d.timeline.some(e=>e.calls.length))
 assert.equal(describe(x).added,null)
 assert.ok(markdown(d).includes(x.rows[0].sig))
})
test('untrusted text stays inert in HTML and empty coverage stays explicit',()=>{
 const d=describe({...x,rows:[]})
 d.address='<script>alert(1)</script>'
 assert.ok(!standalone(d).includes('<script>'))
 assert.match(markdown(d),/0 \/ 0/)
})
test('comparison cannot cross addresses',()=>{
 assert.throws(()=>describe(x,{...x,address:'11111111111111111111111111111111'}),/same address/)
})
