import { readFileSync, writeFileSync } from 'node:fs'
import { compare } from '../../kit/stats.mjs'
import { collect } from './bench.mjs'
import assert from 'node:assert/strict'
const dir=process.argv[2]||'g'
const read=f=>JSON.parse(readFileSync(new URL(dir+'/'+f+'.json',import.meta.url)))
const report=read('ab')
assert.equal(report.rounds,4)
assert.deepEqual(read('builds').a,JSON.parse(readFileSync(new URL('b/builds.json',import.meta.url))).a)
const raw={a:[],b:[]}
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
  const field=run.extra.emailStats
  assert.ok(field.first>field.mounted && field.inputs.length===7 && field.inputs.every(i=>i.draw>0))
  assert.equal(field.invalid.length,2)
  assert.ok(field.pills.some(p=>p.text==='Enter your email') && field.pills.some(p=>p.text==='Check the email format'))
  assert.ok(field.copies>0 && field.top>0 && field.top<780)
  assert.deepEqual(collect(run),run.measures)
  raw[s].push(run.measures)
}
const stats=compare(raw.a,raw.b)
assert.deepEqual(stats,report.result['input@2x'])
const rows=['# Input '+dir+' 配对计时','','|指标|A|候选|差值|门槛|增加轮数|判定|','|---|---:|---:|---:|---:|---:|---|']
for(const [k,v] of Object.entries(stats)){
  rows.push('|'+[k,v.a,v.b,v.delta,v.bar,v.up,v.verdict].join('|')+'|')
  if(v.verdict!=='same'||/load\.|field\.|input\.|gapP|scriptSum/.test(k))console.log(k,v.a,v.b,v.verdict)
}
writeFileSync(new URL(dir+'/metrics.md',import.meta.url),rows.join('\n')+'\n')
