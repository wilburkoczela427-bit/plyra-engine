import {readFileSync} from 'node:fs'
import {compare} from './src/diff.js'
import {analyze,version} from './src/engine.js'
const load=name=>JSON.parse(readFileSync('examples/'+name+'.json'))
const a=load('mainnet'),b=load('window'),c=load('frozen').cases,labels=load('reference')
const d=compare(a,b)
const rows=c.map((item,i)=>{
 const r=analyze(item).evidence[0],expected=labels[i].expected
 return {address:item.address,sig:r.sig,expected,excluded:labels[i].excluded.length,match:JSON.stringify(expected)===JSON.stringify(r.transfers.map(t=>[t.source,t.destination,t.basis]).sort())}
})
console.log(JSON.stringify({version,window:d.b,diff:{address:a.address,shared:d.shared,links:d.links,programs:d.programs,newRepeated:d.newRepeated.length},owner:rows},null,2))