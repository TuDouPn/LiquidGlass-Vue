import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compare } from '../../kit/stats.mjs'
const read = file => JSON.parse(readFileSync(new URL(file+'.json',import.meta.url)))
for (const [dir,page] of [['ab','accordion'],['ab','toast'],['final-accordion','accordion']]) {
  const report=read(dir+'/ab')
  assert.equal(report.rounds,4)
  const replaced=dir==='final-accordion'
  if (replaced) assert.ok(read(dir+'/a/accordion@2x-01').log.some(e=>e.text.includes('ERR_NO_BUFFER_SPACE')))
  const runs={a:[], b:[]}
  for(let round=0;round<4;round++) {
    for(const side of round%2 ? ['b','a'] : ['a','b']) {
      const run=replaced && round===1 ? read(dir+'/repeat-1/'+side) : read(dir+'/'+side+'/'+page+'@2x-0'+round)
      assert.equal(run.url,report.urls[side])
      assert.equal(run.dpr,2)
      assert.equal(run.cpu,6)
      assert.deepEqual(run.dump.viewport.inner,[393,780])
      assert.ok(!run.dump.hidden && run.dump.contexts.some(ctx=>ctx.state==='live'))
      assert.ok(!run.dump.contexts.some(ctx=>ctx.state==='lost'))
      assert.equal(run.extra.path,'/components/'+page)
      assert.ok(run.extra.ok)
      if(page==='accordion') assert.deepEqual(run.extra.state.expanded,['false','true'])
      else assert.equal(run.extra.state.count,2)
      assert.deepEqual(run.log,[])
      assert.deepEqual(run.errors,[])
      const motion=run.dump.wins.find(w=>w.name==='motion')
      assert.equal(motion.inputs.filter(e=>e.type==='pointerdown').length,2)
      assert.ok(run.measures['input.toFrame']>0 && run.measures['input.toDraw']>0)
      runs[side].push(run.measures)
    }
  }
  const result=compare(runs.a,runs.b)
  assert.deepEqual(result,replaced ? read(dir+'/repeat-1/ab') : report.result[page+'@2x'])
  console.log(dir,page,'8 valid')
  for(const [key,stat] of Object.entries(result)) {
    if(stat.verdict!=='same'||['input.toDraw','input.toFrame','motion.gapP95','motion.gapP99','motion.late',
      'motion.scriptSum','motion.gapMax','motion.shadedOffMP','motion.scriptP95','motion.uploadMs'].includes(key)) {
      console.log(key,stat.a,stat.b,stat.verdict)
    }
  }
}
if (!process.argv.includes('--timings')) {
  assert.deepEqual(read('ab/builds'),read('frames/builds'))
  assert.deepEqual(read('ab/builds').a,read('final-accordion/builds').a)
  let total=0
  for(const [page,version] of [['accordion','b'],['toast','b'],['accordion','b2']]) {
    const [a,b]=['a',version].map(side=>read('frames/'+side+'-'+page+'@2x'))
    for (const record of [a,b]) {
      assert.equal(record.startPath,'/components/'+page)
      assert.ok(!record.late && !record.problems.length && record.frames.length>3)
    }
    assert.equal(a.frames.length,b.frames.length)
    const canvas=a.frames.filter((f,i)=>f.canvases.join()!==b.frames[i].canvases.join()).length
    const diff=a.frames.filter((f,i)=>f.png!==b.frames[i].png || f.canvases.join()!==b.frames[i].canvases.join()).length
    if(version==='b2') assert.equal(diff,read('final-accordion/pixels').different)
    else total+=diff
    console.log(page,version,a.frames.length,'frames',diff,'different',canvas,'canvas differences')
  }
  assert.equal(total,read('frames/strict').different)
}
