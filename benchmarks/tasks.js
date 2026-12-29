// Compare equivalent outputs, independently of report formatting.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {analyze} from '../src/engine.js'
const input=JSON.parse(readFileSync('examples/window.json'))
const counts=new Map()
const calls=[]
for (const {sig,tx} of input.rows) {
  assert.equal(tx.meta.err,null)
  const seen=new Set()
  for (const group of tx.meta.innerInstructions) {
    for (const [index,ix] of group.instructions.entries()) {
      if(!['transfer','transferChecked'].includes(ix.parsed?.type))continue
      const {source,destination}=ix.parsed.info
      if(source===destination||![source,destination].includes(input.address))continue
      const peer=source===input.address?destination:source
      seen.add(peer)
      calls.push({sig,parent:group.index,index,peer})
    }
  }
  for(const peer of seen) counts.set(peer,1+(counts.get(peer)||0))
}
const repeated=[...counts].filter(([,n])=>n>1).sort()
const report=analyze(input)
const matches=report.links.filter(x=>x.count>1).map(x=>[x.id,x.count]).sort()
assert.deepEqual(matches,repeated)
assert.equal(calls.length,9)
assert.equal(repeated.length,2)
assert.deepEqual(report.evidence.flatMap(r=>r.transfers.map(t=>[r.sig,t.peer])),calls.map(c=>[c.sig,c.peer]))
console.log(JSON.stringify({records:input.rows.length,inner:calls,repeated,engine:report.links},null,2))
