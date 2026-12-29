import {analyze} from './engine.js'
import {compare} from './diff.js'

export function describe(input, previous=null){
  const r=analyze(input)
  const changes=previous?compare(previous,input):null
  const added=changes?.links.filter(x=>!x.from).map(x=>x.id)??null
  const timeline=r.evidence.map((e,i)=>{
    const tx=input.rows[i].tx
    const calls=e.status==='parsed'?(tx.meta.innerInstructions||[]).flatMap(g=>
      g.instructions.map((ix,j)=>({parent:g.index,inner:j,type:ix.parsed?.type,info:ix.parsed?.info})).filter(x=>
        ['transfer','transferChecked'].includes(x.type)&&e.transfers.some(t=>t.source===x.info?.source&&t.destination===x.info?.destination))
    ):[]
    return {...e,calls}
  })
  return {version:r.version,address:r.address,coverage:{parsed:r.parsed,total:r.total},added,shared:changes?.shared??null,
    repeated:r.links.filter(p=>p.count>1),programs:r.programs,links:r.links,timeline}
}

function plain(v){return String(v??'unknown').replace(/[^a-zA-Z0-9:., +/—→·-]/g,'?')}
export function markdown(report){
  const r=report
  const lines=['# Plyra Exposure Report '+plain(r.version),plain(r.address),
    'Parsed '+r.coverage.parsed+' / '+r.coverage.total+'. Missing records limit comparisons. Addresses do not identify people.',
    '## New in this window',...(r.added===null?['No baseline selected.']:['Shared signatures '+r.shared,...r.added.map(plain)]),
    '## Transfer peers',...r.links.map(x=>plain(x.id)+' × '+x.count),
    '## Repeated peers',...r.repeated.map(x=>plain(x.id)+' × '+x.count),
    '## Programs',...r.programs.map(x=>plain(x.id)+' × '+x.count),'## Timeline · input order']
  for(const e of r.timeline){
    lines.push('### Slot '+plain(e.slot)+' · '+plain(e.status)+(Number.isFinite(e.time)?' · '+new Date(e.time*1000).toISOString():''))
    if(/^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(e.sig))lines.push('https://explorer.solana.com/tx/'+e.sig)
    for(const t of e.transfers||[])lines.push(plain(t.source)+' → '+plain(t.destination)+' · '+plain(t.units)+' base units · '+plain(t.asset)+' · '+plain(t.basis))
    for(const x of e.calls)lines.push('Outer '+plain(x.parent)+' / inner '+x.inner+' · '+plain(x.type)+' · '+plain(x.info.tokenAmount?.uiAmountString??x.info.amount??x.info.lamports)+' '+(x.info.tokenAmount?'tokens':'base units'))
  }
  return lines.join('\n\n')
}
export function standalone(report){
  const safe=markdown(report).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Plyra Exposure Report</title><style>body{background:#02140e;color:#dafff4;max-width:850px;margin:5% auto;padding:20px;overflow-wrap:anywhere;font:16px/1.5 system-ui}a,h2{color:#73efc3}</style><main>'+safe.split('\n\n').map(s=>{
    const level=s.match(/^#+/)?.[0].length
    if(level)return '<h'+level+'>'+s.slice(level+1)+'</h'+level+'>'
    return s.startsWith('https://explorer.solana.com/tx/')?'<a rel="noreferrer" href="'+s+'">'+s+'</a>':'<p>'+s+'</p>'
  }).join('')+'</main></html>'
}
