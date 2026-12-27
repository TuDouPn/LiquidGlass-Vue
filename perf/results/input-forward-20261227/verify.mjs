// Offline verification of the initial and final production runs.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compare } from '../../kit/stats.mjs'

const read = path => JSON.parse(readFileSync(new URL(path + '.json', import.meta.url)))
const baseline = read('ab/builds').a
for (const phase of ['ab', 'final']) {
  assert.deepEqual(read(phase + '/builds').a, baseline)
  const runs = { a: [], b: [] }
  for (let round = 0; round < 4; round++) {
    for (const side of round % 2 ? ['b','a'] : ['a','b']) {
      const row = read(phase + '/' + side + '/input@2x-0' + round)
      assert.equal(row.cpu, 6)
      assert.equal(row.dpr, 2)
      assert.deepEqual(row.dump.viewport.inner, [393,780])
      assert.ok(!row.dump.hidden && row.extra.ok && row.extra.state.value === 'me@')
      assert.equal(row.extra.path, '/components/input')
      assert.ok(row.dump.contexts.some(ctx => ctx.state === 'live'))
      assert.ok(row.dump.contexts.every(ctx => ctx.state !== 'lost'))
      assert.deepEqual(row.errors, [])
      assert.deepEqual(row.log, [])
      const inputs = row.dump.wins.find(w => w.name === 'motion').inputs
      assert.equal(inputs.filter(i => i.type === 'input').length, 3)
      assert.equal(inputs.filter(i => i.type === 'keydown').length, 3)
      assert.ok(row.measures['input.toFrame'] > 0 && row.measures['input.toDraw'] > 0)
      runs[side].push(row.measures)
    }
  }
  const metrics = compare(runs.a, runs.b)
  assert.deepEqual(metrics, read(phase + '/ab').result['input@2x'])
  console.log(phase, '8 valid')
  for (const [key, stat] of Object.entries(metrics)) {
    if (stat.verdict !== 'same' || ['input.toFrame','input.toDraw','motion.gapP95','motion.gapP99',
      'motion.scriptSum','motion.draws','motion.late','motion.uniforms','load.firstGlass'].includes(key)) {
      console.log(key, stat.a, stat.b, stat.verdict)
    }
  }
}
assert.deepEqual(read('frames/builds'), read('ab/builds'))
const [a,b] = ['a','b2'].map(side => read('frames/' + side + '-input@2x'))
for (const record of [a,b]) {
  assert.ok(!record.late && !record.problems.length)
  assert.equal(record.targetPath, '/components/input')
}
assert.equal(a.frames.length,b.frames.length)
const canvas = a.frames.filter((f,i) => f.canvases.join() !== b.frames[i].canvases.join()).length
const different = a.frames.filter((f,i) => f.png !== b.frames[i].png || f.canvases.join() !== b.frames[i].canvases.join()).length
assert.equal(different, read('frames/final').different)
const a2 = read('frames/a2-input@2x')
assert.ok(!a2.late && !a2.problems.length && a2.frames.length === a.frames.length)
const unmatched = b.frames.filter((frame, index) => ![a.frames[index], a2.frames[index]].some(ref =>
  ref.png === frame.png && ref.canvases.join() === frame.canvases.join())).length
assert.equal(unmatched, 0)
assert.equal(read('frames/multi').different, 0)
console.log({ frames:a.frames.length, different, canvas, unmatched })
