// Recompute the four paired comparisons and check the recorded interaction outcomes.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compare } from '../../kit/stats.mjs'

const read = path => JSON.parse(readFileSync(new URL(path + '.json',import.meta.url)))
function verify(prefix, rich) {
  const runs = {a:[],b:[]}
  for (let i=0; i<4; i++) {
    for (const side of i%2 ? ['b','a'] : ['a','b']) {
      const row = read(prefix + '/' + side + (rich ? i : '/select@2x-0' + i))
      assert.equal(row.url, 'http://127.0.0.1:' + (side==='a' ? 5221 : 5222))
      assert.equal(row.cpu,6)
      assert.equal(row.dpr,2)
      assert.deepEqual(row.dump.viewport.inner,[393,780])
      assert.ok(!row.dump.hidden && row.dump.contexts.some(c=>c.state==='live'))
      assert.ok(row.dump.contexts.every(c=>c.state!=='lost'))
      assert.deepEqual(row.errors,[])
      assert.deepEqual(row.log,[])
      const inputs = row.dump.wins.find(w=>w.name==='motion').inputs
      assert.equal(inputs.filter(e=>e.type==='pointerdown').length,rich ? 1 : 2)
      if (rich) {
        assert.equal(inputs.filter(e=>e.type==='input').length,5)
        assert.deepEqual(row.verification,{ok:true,text:'Light',result:['light','Light']})
      } else {
        assert.equal(row.extra.path,'/components/select')
        assert.ok(row.extra.ok && row.extra.state.value==='express')
        assert.ok(row.measures['input.toFrame']>0)
      }
      assert.ok(row.measures['input.toDraw']>0)
      runs[side].push(row.measures)
    }
  }
  const report = read(prefix+'/ab')
  const result = compare(runs.a,runs.b)
  assert.deepEqual(result,rich ? report : report.result['select@2x'])
  console.log(prefix, '8 completed, no console or GL errors')
  for (const [k,v] of Object.entries(result)) {
    // The animation timestamp can precede the keystroke in the same frame.
    if (rich && k==='input.toFrame') continue
    if (v.verdict!=='same' || ['input.toDraw','input.toFrame','input.eventMax','motion.gapP95','motion.gapP99',
      'motion.gapMax','motion.late','motion.drawMs','motion.copyMs','motion.scriptSum'].includes(k))
      console.log(k,v.a,v.b,v.verdict)
  }
}
function frames(prefix, timing) {
  assert.deepEqual(read(prefix+'builds'),read(timing+'builds'))
  const [a,b]=['a','b'].map(s=>read(prefix+s+'-select@2x'))
  for(const rec of [a,b]) {
    assert.deepEqual(rec.problems,[])
    assert.ok(!rec.late && rec.dpr===2 && rec.startPath==='/components/select')
    assert.equal(rec.frames.length,191)
  }
  const different = a.frames.filter((f,i)=>f.png!==b.frames[i].png || f.canvases.join()!==b.frames[i].canvases.join()).length
  assert.equal(different,read(prefix+'strict').different)
  console.log(prefix, different, 'strict differences')
}
assert.deepEqual(read('ab/builds'),read('rich/builds'))
verify('ab',false)
verify('rich',true)
frames('frames/','ab/')
verify('final',false)
verify('final/rich',true)
frames('final/frames/','final/')
