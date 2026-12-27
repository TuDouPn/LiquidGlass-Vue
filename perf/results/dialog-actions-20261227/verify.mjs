import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compare } from '../../kit/stats.mjs'

const read = p => JSON.parse(readFileSync(new URL(p+'.json',import.meta.url)))
for (const phase of ['ab','result']) verify(phase)

function verify(phase) {
  const runs = {a:[], b:[]}
  for (let i=0;i<4;i++) {
    for (const side of i%2 ? ['b','a'] : ['a','b']) {
      const row=read(phase+'/'+side+'/dialog@2x-0'+i)
      assert.equal(row.url, 'http://127.0.0.1:'+(side==='a'?5221:5222))
      assert.equal(row.dpr,2)
      assert.equal(row.cpu,6)
      assert.deepEqual(row.dump.viewport.inner,[393,780])
      assert.ok(!row.dump.hidden && row.dump.contexts.some(c=>c.state==='live'))
      assert.ok(!row.dump.contexts.some(c=>c.state==='lost'))
      assert.ok(row.extra.ok && row.extra.state.focus && !row.extra.state.open)
      assert.equal(row.extra.path,'/components/dialog')
      assert.deepEqual(row.errors,[])
      assert.deepEqual(row.log,[])
      const inputs=row.dump.wins.find(w=>w.name==='motion').inputs
      assert.deepEqual(inputs.map(i=>i.type),['pointerdown','pointerup','keydown'])
      assert.ok(inputs[0].toDraw>0 && inputs[0].toFrame>0)
      runs[side].push(row.measures)
    }
  }
  const results=compare(runs.a,runs.b)
  assert.deepEqual(results,read(phase+'/ab').result['dialog@2x'])
  console.log(phase,'8 valid samples')
  for (const [k,v] of Object.entries(results)) {
    if (v.verdict!=='same' || ['motion.gapMax','motion.gapP95','input.toDraw','input.toFrame','motion.scriptSum'].includes(k))
      console.log(k,v.a,v.b,v.verdict)
  }
}
const [before,after]=read('geometry')
assert.deepEqual(before.short,after.short)
assert.ok(before.long[1].overflow>0 && after.long[1].overflow===0)
assert.equal(read('layouts').length,14)
assert.deepEqual(read('frames/builds'),read('ab/builds'))
assert.deepEqual(read('frames/builds').a,read('result/builds').a)
const a=read('frames/a-dialog@2x')
for (const [side,report] of [['b','frames/strict'],['b2','frames/final'],['b3','frames/b3'],['b4','result/pixels']]) {
  const b=read('frames/'+side+'-dialog@2x')
  for(const record of [a,b]) {
    assert.equal(record.targetPath,'/components/dialog')
    assert.ok(!record.late && !record.problems.length)
    assert.equal(record.frames.length,213)
  }
  const canvas=a.frames.filter((f,i)=>f.canvases.join()!==b.frames[i].canvases.join()).length
  const diff=a.frames.filter((f,i)=>f.png!==b.frames[i].png || f.canvases.join()!==b.frames[i].canvases.join()).length
  assert.equal(diff,read(report).different)
  console.log(side,'213 frames, strict differences',diff,'canvas differences',canvas)
}
