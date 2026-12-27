import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { compare } from '../../kit/stats.mjs'
const read=file=>JSON.parse(readFileSync(new URL(file+'.json',import.meta.url)))
const text=['# GlassInput 测量明细','','列出所有过门槛的指标及部分未过门槛的交互指标。数值取四轮中位数。gain 表示数值减小，loss 表示数值增大，same 表示未过门槛。']
const phases=['normal','errors','final']
if(!process.argv.includes('--intermediate')) phases.push('result/errors','result/normal')
for(const phase of phases){
  const error=phase.endsWith('errors')
  const report=read(phase+'/ab')
  assert.equal(report.rounds,4)
  assert.deepEqual(read(phase+'/builds').a,read('normal/builds').a)
  const runs={a:[],b:[]}
  const edits={a:[],b:[]}
  for(let i=0;i<4;i++) for(const side of i%2?['b','a']:['a','b']){
    const x=read(phase+'/'+side+'/input@2x-0'+i)
    assert.equal(x.url,report.urls[side])
    assert.equal(x.dpr,2)
    assert.equal(x.cpu,6)
    assert.deepEqual(x.dump.viewport.inner,[393,780])
    assert.ok(!x.dump.hidden && !x.lost && x.dump.contexts.length && x.dump.contexts.every(c=>c.state==='live'))
    assert.equal(x.extra.path,'/components/input')
    assert.ok(x.extra.ok)
    assert.equal(x.extra.state.value,error?'me@a.co':'me@')
    if(error){
      const {flags,messages,pills,submitted}=x.extra.checks
      assert.deepEqual(flags,['missing','mismatch'])
      assert.equal(submitted,1)
      assert.ok(messages.length===2 && messages.every(m=>m&&pills.includes(m)))
    }
    assert.deepEqual(x.log,[])
    assert.deepEqual(x.errors,[])
    assert.equal(x.measures['errors.gl'],0)
    assert.equal(x.measures['errors.console'],0)
    const motion=x.dump.wins.find(w=>w.name==='motion')
    const inputs=motion.inputs
    if(error){
      const first=inputs.find(i=>i.type==='keydown').ts
      const end=inputs.filter(i=>i.type==='pointerdown')[1].ts
      // Diagnostic only: frame intervals ending between the first letter
      // and the next submit. The primary verdict covers the full motion.
      const gaps=motion.frames.filter(f=>f.ts+f.gap>=first && f.ts+f.gap<end).map(f=>f.gap)
      edits[side].push({duration:end-first,over50:gaps.filter(g=>g>50).length,max:Math.max(...gaps)})
    }
    assert.equal(inputs.filter(e=>e.type==='pointerdown').length,error?3:1)
    for(const type of ['keydown','input'])assert.equal(inputs.filter(e=>e.type===type).length,error?7:3)
    assert.ok(x.measures['input.toFrame']>0&&x.measures['input.toDraw']>0)
    runs[side].push(x.measures)
  }
  const result=compare(runs.a,runs.b)
  if(error)writeFileSync(new URL(phase+'/editing.json',import.meta.url),JSON.stringify({edits,stats:compare(edits.a,edits.b)},null,2)+'\n')
  assert.deepEqual(result,report.result['input@2x'])
  console.log(phase,'8 valid')
  text.push('','## ['+phase+']('+phase+'/ab.json)','','|指标|A|B|差值|门槛|B 增加轮数|判定|','|---|---:|---:|---:|---:|---:|---|')
  for(const [key,s] of Object.entries(result)){
    if(s.verdict!=='same'||/input\.|motion\.(gap|late|script|draws|styles|rects|uniforms|uploads)|load\.(tbt|fcp|firstGlass)/.test(key)){
      text.push('|'+[key,s.a,s.b,s.delta,s.bar,s.up,s.verdict].join('|')+'|')
      if(s.verdict!=='same'||/input\.to|gapP|scriptSum|scriptP95|late/.test(key))console.log(key,s.a,s.b,s.verdict)
    }
  }
}
assert.deepEqual(read('errors/builds'),read('final/builds'))
if(!process.argv.includes('--intermediate')) assert.deepEqual(read('result/errors/builds'),read('result/normal/builds'))
writeFileSync(new URL('metrics.md',import.meta.url),text.join('\n')+'\n')
if(!process.argv.includes('--timings')) for(const dir of process.argv.includes('--intermediate')?['']:['','result/']){
  assert.deepEqual(read(dir+'frames/builds'),read(dir?dir+'normal/builds':'final/builds'))
  const [a,b]=['a','b'].map(id=>read(dir+'frames/'+id+'-input@2x'))
  for(const rec of [a,b]){
    assert.equal(rec.startPath,'/components/input')
    assert.ok(!rec.late && !rec.problems.length)
    assert.ok(rec.frames.length>3)
  }
  assert.equal(a.frames.length,b.frames.length)
  const canvas=a.frames.filter((f,i)=>f.canvases.join()!==b.frames[i].canvases.join()).length
  const different=a.frames.filter((f,i)=>f.png!==b.frames[i].png||f.canvases.join()!==b.frames[i].canvases.join()).length
  assert.equal(different,read(dir+'frames/strict').different)
  console.log(dir+'frames',a.frames.length,'different',different,'canvases',canvas)
}
