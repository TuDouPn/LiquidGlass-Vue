// Keep strict differences and also compare the same lighting history at seven checkpoints.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

for (const id of process.argv.slice(2)) {
  assert.match(id,/^dark-(final-)?diagnostic$/)
  const dir = join(import.meta.dirname,'../11',id)
  const load = name => JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'))
  const summary = load('summary')
  assert.ok(['failed','passed'].includes(summary.status))
  const rows = {}
  for (const [name,left,right] of [
    ['frame','frame-a','frame-b'],['face','face-a','face-b'],
    ['a-vs-disabled','face-a','face-c'],['b-vs-disabled','face-b','face-c']
  ]) {
    const a = load(left), b = load(right)
    const result = summary.comparisons[name]
    let frames = 0
    const mismatch = []
    assert.deepEqual(Object.keys(a.phases), Object.keys(b.phases))
    for (const [key,x] of Object.entries(a.phases)) {
      const y = b.phases[key]
      assert.deepEqual(x.input,y.input)
      assert.equal(x.frames.length,y.frames.length)
      for (let i=0; i<x.frames.length; i++) {
        const one = x.frames[i], two = y.frames[i]
        assert.equal(one.image.hash.length,64)
        assert.equal(two.image.hash.length,64)
        if (one.image.hash!==two.image.hash) mismatch.push({name:key,index:i})
        frames++
      }
    }
    for(const r of [a,b]) {
      assert.deepEqual(r.errors,[])
      assert.equal(r.clicks,1)
      assert.equal(r.phases.dark.state.tone,'dark')
      assert.equal(r.phases.light.state.tone,'light')
      assert.equal(r.phases.dark.state.ancestor,'rgb(17, 17, 17)')
      assert.equal(r.phases.light.state.ancestor,'rgb(212, 229, 250)')
    }
    assert.equal(frames,168)
    assert.deepEqual(mismatch,result.diffs)
    rows[name] = {frames,mismatch,totals:result.totals}
  }
  const a = load('frame-a').implicit, b = load('frame-b').implicit
  const keys = ['explicit','transparent','fallback','zero2','repeated','zero3','fallback2']
  const states = []
  for (const key of keys) {
    const x=a[key], y=b[key]
    const expected = ['zero2','zero3','transparent'].includes(key)?0:.7
    for (const r of [x,y]) {
      assert.equal(r.state.tone,'dark')
      assert.ok(Math.abs(r.state.tint-expected)<1e-6)
      assert.ok(r.state.errors.every(e=>!e))
    }
    assert.deepEqual(x.image,y.image)
    assert.deepEqual(x.detail.uniforms.uLight,y.detail.uniforms.uLight)
    states.push({key,tint:y.state.tint,light:y.detail.uniforms.uLight,hash:y.image.hash})
  }
  for(const x of [a,b]){
    assert.notEqual(x.transparent.image.hash,x.fallback.image.hash)
    assert.equal(x.transparent.image.hash,x.zero2.image.hash)
    assert.equal(x.zero2.image.hash,x.zero3.image.hash)
    assert.equal(x.fallback.image.hash,x.repeated.image.hash)
    assert.equal(x.repeated.image.hash,x.fallback2.image.hash)
  }
  const report={strictStatus:summary.status,rawIssues:summary.errors,matchedLightingStates:states,rows}
  writeFileSync(join(dir,'review.json'),JSON.stringify(report,null,2)+'\n')
  console.log(id, summary.status, states.length, 'matching states, differences by pair',Object.values(rows).map(x=>x.mismatch.length))
}
