import { readFileSync, writeFileSync } from 'node:fs'
import { compare } from '../../kit/stats.mjs'
import assert from 'node:assert/strict'
const dir=process.argv[2]||'site'
const read=f=>JSON.parse(readFileSync(new URL(dir+'/'+f+'.json',import.meta.url)))
const report=read('ab')
const raw={a:[],b:[]},enhanced={a:[],b:[]}
for(let i=0;i<4;i++) for(const s of i%2?['b','a']:['a','b']){
  const run=read(s+'/input@2x-0'+i)
  assert.ok(run.extra.ok && run.extra.state.value==='me@a.co' && run.url===report.urls[s])
  assert.equal(run.cpu,6)
  assert.equal(run.dpr,2)
  assert.deepEqual(run.dump.viewport.inner,[393,780])
  assert.ok(!run.dump.hidden && run.dump.contexts.length && run.dump.contexts.every(c=>c.state==='live'))
  assert.deepEqual(run.log,[])
  assert.deepEqual(run.errors,[])
  assert.deepEqual(run.extra.checks.flags,['missing','mismatch'])
  assert.equal(run.extra.checks.submitted,1)
  const w=run.dump.wins.find(win=>win.name==='motion')
  const typed=w.inputs.filter(e=>e.type==='input')
  assert.equal(typed.length,7)
  assert.equal(w.inputs.filter(e=>e.type==='pointerdown').length,3)
  const l=run.dump.wins.find(win=>win.name==='load')
  const {fcp,longtasks}=run.dump.vitals
  const overlap=longtasks.reduce((n,[t,d])=>n+Math.max(0,Math.min(t+d,l.t1)-Math.max(t+50,fcp)),0)
  raw[s].push(run.measures)
  enhanced[s].push({...run.measures,overlap,firstTyped:typed[0].toDraw,styles:l.n['layout.style']})
}
assert.deepEqual(compare(raw.a,raw.b),report.result['input@2x'])
const stats=compare(enhanced.a,enhanced.b)
writeFileSync(new URL(dir+'/extended.json',import.meta.url),JSON.stringify(stats,null,2)+'\n')
for(const [k,v] of Object.entries(stats))if(v.verdict!=='same'||/styles|overlap|firstTyped|firstGlass|input\.|gapP|scriptSum/.test(k))console.log(k,v.a,v.b,v.verdict)
