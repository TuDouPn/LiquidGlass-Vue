import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {compare} from '../../kit/stats.mjs'
const dir = import.meta.dirname
const get = name => JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'))
const report = {}
function check(page, load, expected) {
  const runs = {a:[],b:[]}
  for(const s of ['a','b']) for(let i=0;i<4;i++) runs[s].push(load(s,i))
  const result = compare(runs.a,runs.b)
  // JSON stores a delta rounded to negative zero as zero.
  assert.deepEqual(JSON.parse(JSON.stringify(result)),expected,page)
  report[page] = {samples:8,runs}
}
for(const page of ['select','slider','radio']){
  const label = page+'@2x'
  check('standard-'+page,(side,i)=>{
    const r=get('standard/'+side+'/'+label+'-0'+i)
    assert.ok(r.dpr===2 && r.cpu===6 && !r.dump.hidden && r.page===page)
    assert.deepEqual(r.errors,[])
    assert.deepEqual(r.log,[])
    assert.ok(r.dump.contexts.length && r.dump.contexts.every(c=>c.state==='live'))
    const motion=r.dump.wins.find(w=>w.name==='motion')
    const n=page==='slider'?1:2
    assert.equal(motion.inputs.filter(e=>e.type==='pointerdown').length,n)
    assert.equal(motion.inputs.filter(e=>e.type==='pointerup').length,n)
    assert.ok(r.measures['motion.draws']>0 && r.measures['input.toFrame']>0)
    if(page==='radio') assert.ok(r.verification.ok)
    return r.measures
  },get('standard/ab').result[label])
}
check('drag',(s,i)=>{
  const r=get('drag/'+s+i)
  assert.equal(r.events.length,26)
  assert.ok(r.initial===40 && r.value===83 && r.connected && r.cpu===6 && r.dpr===2)
  assert.deepEqual(r.log,[])
  assert.deepEqual(r.errors,[])
  return r.measures
},get('drag/summary'))
for (const page of ['button','select','select40','select80']) {
  check('first-'+page,(s,i)=>{
    const r=get('first/'+page+'-'+i+s)
    assert.equal(r.side,s)
    assert.ok(r.painted && r.gl.length && r.gl.every(c=>c===0))
    assert.deepEqual(r.viewport,[393,780,2])
    assert.deepEqual(r.log,[])
    assert.deepEqual(r.actions,[page==='button'?'clicked':'2'])
    if(page!=='button') assert.equal(r.options,Number(page.slice(6))||8)
    return r.metrics
  },get('first/'+page+'-comparison'))
}
for (const page of ['wave','band']) {
  const {rows,comparison}=get('transitions/'+page)
  assert.equal(rows.length,8)
  assert.equal(rows.map(r=>r.side).join(''),'abbaabba')
  for(const phase of ['first','repeat']){
    check(page+'-'+phase,(s,i)=>{
      const r=rows.find(row=>row.side===s && row.round===i)
      assert.ok(r[phase].draws>1 && r[phase].changes===1)
      assert.deepEqual(r.errors,[])
      assert.deepEqual(r.log,[])
      return r[phase]
    },comparison[phase])
  }
}
const t=[]
for(const [name,{runs}] of Object.entries(report)){
  for(const [metric,r] of Object.entries(compare(runs.a,runs.b))) t.push([name,metric,r.a,r.b,r.delta,r.bar,r.down,r.up,r.n,r.verdict].join(','))
}
writeFileSync(join(dir,'supplement.csv'),['test,metric,a,b,delta,threshold,down,up,n,verdict',...t].join('\n')+'\n')
console.log('24 standard, 8 drag, 32 cold, 16 transition samples checked, including repeat actions.')
