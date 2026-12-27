import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compare } from '../../kit/stats.mjs'

for (const prefix of ['', 'final/']) verify(prefix)

function verify(prefix) {
  const read = file => JSON.parse(readFileSync(new URL(prefix + file + '.json', import.meta.url)))
  console.log(prefix || 'initial')
  for (const name of ['legacy', 'panels']) {
    const { rows, comparison } = read(name + '/tab-bar')
    assert.equal(rows.map(row => row.side).join(''), 'abbaabba')
    for (const [index, row] of rows.entries()) {
      assert.equal(row.round, Math.floor(index / 2))
      assert.deepEqual(row.viewport, [393, 780, 2])
      assert.ok(row.verification.ok && row.verification.settled)
      assert.deepEqual(row.verification.changes, ['month', 'day', 'year'])
      if (name === 'panels') assert.deepEqual(row.verification.visible, ['year'])
      assert.deepEqual(row.errors, [])
      assert.deepEqual(row.log, [])
      assert.ok(Object.values(row.metrics).every(Number.isFinite))
    }
    const metrics = side => rows.filter(row => row.side === side).map(row => row.metrics)
    assert.deepEqual(compare(metrics('a'), metrics('b')), comparison)
    console.log(name, rows.length, 'valid')
    for (const [key, stat] of Object.entries(comparison)) {
      if (stat.verdict !== 'same' || ['toFrame', 'toDraw', 'gapP95', 'gapMax', 'late', 'scriptSum', 'copyMs'].includes(key)) {
        console.log(key, stat.a, stat.b, stat.verdict)
      }
    }
  }
  assert.deepEqual(read('panels/builds'), read('frames/builds'))
  const recordings = ['a','b'].map(side => read('frames/' + side + '-tab-bar@2x'))
  for (const record of recordings) {
    assert.ok(record.verification.ok && !record.late && !record.problems.length)
    assert.deepEqual(record.verification.visible, ['year'])
    assert.equal(record.frames.length, 253)
  }
  const [a,b] = recordings.map(r => r.frames)
  assert.deepEqual(a.map(f => f.canvases), b.map(f => f.canvases))
  const different = a.filter((f,i) => f.png !== b[i].png).length
  assert.equal(different, read('frames/strict').different)
  console.log('253 matching canvas frames, strict screenshot differences', different)
}
