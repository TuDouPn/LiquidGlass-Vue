import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { compare } from '../../kit/stats.mjs'
const read = path => JSON.parse(readFileSync(new URL(path+'.json',import.meta.url)))
const lines=['# Carousel 配对中位数与判定','','表中列出达到门槛的指标和主要用户体验指标。计数增减沿用脚本的机械判定。各目录 ab.json 含完整结果。']
for(const dir of ['bend','plain','final','result/bend','result/plain']) {
  const report=read(dir+'/ab')
  assert.equal(report.rounds,4)
  const runs={a:[],b:[]}
  const overlap={a:[],b:[]}
  for(let i=0;i<4;i++) for(const side of i%2?['b','a']:['a','b']) {
    const x=read(dir+'/'+side+'/carousel@2x-0'+i)
    assert.equal(x.url,report.urls[side])
    assert.equal(x.dpr,2)
    assert.equal(x.cpu,6)
    assert.deepEqual(x.dump.viewport.inner,[393,780])
    assert.ok(!x.dump.hidden && x.dump.contexts.every(c=>c.state==='live'))
    assert.equal(x.dump.contexts.length,side==='b'&&!dir.endsWith('plain')?2:1)
    assert.equal(x.extra.path,'/components/carousel')
    assert.ok(x.extra.ok)
    assert.equal(x.extra.state.selected,'3')
    assert.deepEqual(x.log,[])
    assert.deepEqual(x.errors,[])
    assert.equal(x.measures['errors.gl'],0)
    assert.equal(x.measures['errors.console'],0)
    assert.ok(!x.lost)
    const motion=x.dump.wins.find(w=>w.name==='motion')
    assert.equal(motion.inputs.filter(e=>e.type==='pointerdown').length,1)
    assert.ok(x.measures['input.toFrame']>0 && x.measures['input.toDraw']>0)
    runs[side].push(x.measures)
    const {fcp,longtasks}=x.dump.vitals
    const end=x.dump.wins.find(w=>w.name==='load').t1
    const crossing=longtasks.filter(([t,d])=>t<fcp&&t+d>fcp)
    const blocking=longtasks.reduce((n,[t,d])=>n+Math.max(0,Math.min(t+d,end)-Math.max(fcp,t+50)),0)
    overlap[side].push({blocking,crossing})
  }
  const target=compare(runs.a,runs.b)
  assert.deepEqual(target,report.result['carousel@2x'])
  if(dir.startsWith('result')){
    const stats=compare(overlap.a,overlap.b).blocking
    console.log(dir,stats)
    writeFileSync(new URL(dir+'/overlap.json',import.meta.url),JSON.stringify({stats,overlap},null,2)+'\n')
  }
  lines.push('','## ['+dir+']('+dir+'/ab.json)','','|指标|A|B|B − A|门槛|B 增加轮数|判定|','|---|---:|---:|---:|---:|---:|---|')
  console.log(dir,'8 valid')
  for(const [key,s] of Object.entries(target)) {
    if (s.verdict!=='same' || /input\.to|motion\.(gap|late|script|uploadMs|drawMs)|load\.(tbt|fcp)/.test(key)) {
      lines.push('|'+[key,s.a,s.b,s.delta,s.bar,s.up,s.verdict].join('|')+'|')
      if (dir.startsWith('result')) console.log(key,s.a,s.b,s.verdict)
    }
  }
}
assert.deepEqual(read('frames/builds').a,read('result/bend/builds').a)
const [a,b]=['a','last'].map(key=>read('frames/'+key+'-carousel@2x'))
for(const rec of [a,b]){
  assert.equal(rec.startPath,'/components/carousel')
  assert.ok(!rec.late && !rec.problems.length)
  assert.equal(rec.frames.length,157)
}
const diff=a.frames.filter((f,i)=>f.png!==b.frames[i].png || f.canvases.join()!==b.frames[i].canvases.join()).length
assert.equal(diff,read('result/pixels').different)
console.log('frames',a.frames.length,'different',diff)
writeFileSync(new URL('metrics.md',import.meta.url),lines.join('\n')+'\n')
