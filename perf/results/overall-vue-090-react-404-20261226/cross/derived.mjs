// Offline post hoc analysis. Run with --verify-raw while the original probe dumps are available.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { compare, round } from '../../../kit/stats.mjs'

const file = name => new URL(name, import.meta.url)
const read = name => readFileSync(file(name), 'utf8')
const verify = process.argv.includes('--verify-raw')
const csv = name => {
  // The archived files have no quoted fields. Reject schema changes rather than shifting columns.
  const [fields, ...rows] = read(name).trim().split(/\r?\n/).map(line => line.split(','))
  return rows.map(row => {
    assert.equal(row.length, fields.length, name)
    assert.ok(row.every(value => !value.includes('"')), name)
    return Object.fromEntries(fields.map((key, i) => {
      const value = row[i]
      return [key, value === '' ? null : Number.isFinite(+value) ? +value : value]
    }))
  })
}
const rounds = csv('rounds.csv')
const peaks = new Map(csv('intervals.csv').map(row => [row.sample, row]))
const original = JSON.parse(read('comparison.json'))
const samples = {}
const input = { recorded: 0, earlierFrameStamp: [] }
assert.equal(rounds.length, 156)
assert.equal(peaks.size, rounds.length)

for (const row of rounds) {
  const id = row.scenario + '-' + (row.round - 1) + row.side
  const peak = peaks.get(id)
  assert.ok(peak && !samples[id] && row.valid === 'true', id)
  assert.equal(row['motion.gapMax'], peak.gap, id)
  const copies = row['motion.copies']
  assert.equal(copies === 0, ['gather', 'sweep'].includes(row.scenario), id)
  const toDraw = row['input.toDraw'], toFrame = row['input.toFrame']
  if (row.scenario !== 'cards') {
    assert.ok(Number.isFinite(toDraw) && Number.isFinite(toFrame), id)
    input.recorded++
    if (toFrame < toDraw) input.earlierFrameStamp.push({ id, toDraw, toFrame, difference: round(toFrame - toDraw, 3) })
  } else {
    assert.equal(toDraw, null)
    assert.equal(toFrame, null)
  }
  const sample = samples[id] = {
    copyMsEach: copies ? row['motion.copyMs'] / copies : null,
    gt25le50: row['motion.late'] - peak.over50,
    gt50: peak.over50,
    gt100: peak.over100,
  }
  assert.ok(sample.gt25le50 >= 0 && sample.gt50 >= sample.gt100, id)
  if (verify) {
    const raw = JSON.parse(read('../../../out/p9/cross/all/' + id + '.json'))
    assert.ok(raw.ok && raw.page === row.scenario, id)
    const motion = raw.dump.wins.find(w => w.name === 'motion')
    const first = motion.inputs.find(i => i.type === 'pointerdown' || i.type === 'keydown')
    assert.equal(round(first?.toDraw, 3) ?? null, toDraw, id)
    assert.equal(round(first?.toFrame, 3) ?? null, toFrame, id)
    assert.equal(motion.n['g2d.drawImageGL'] ?? 0, copies, id)
    assert.equal(round(motion.ms['g2d.drawImageGL'] ?? 0, 3), row['motion.copyMs'], id)
    const count = (lo, hi = Infinity) => motion.frames.filter(f => f.gap > lo && f.gap <= hi).length
    assert.equal(sample.gt25le50, count(25, 50), id)
    assert.equal(sample.gt50, count(50), id)
    assert.equal(sample.gt100, count(100), id)
  }
}

const pairs = {}
for (const [pair, scenarios] of Object.entries(original)) {
  pairs[pair] = {}
  for (const [scenario, metrics] of Object.entries(scenarios)) {
    const source = [...pair].map(side => rounds.filter(r => r.scenario === scenario && r.side === side))
    for (const group of source) assert.deepEqual(group.map(r => r.round), [1, 2, 3, 4])
    const replay = compare(...source)
    for (const [key, { interpretation, ...metric }] of Object.entries(metrics)) {
      assert.deepEqual(replay[key], metric, pair + '/' + scenario + '/' + key)
    }
    const result = compare(...[...pair].map(side => [0, 1, 2, 3].map(i => samples[scenario + '-' + i + side])))
    for (const metric of Object.values(result)) assert.equal(metric.n, 4)
    pairs[pair][scenario] = result
  }
}
const json = JSON.stringify({ input, pairs, samples }, null, 2) + '\n'
if (process.argv.includes('--save')) writeFileSync(file('derived.json'), json)
else assert.equal(read('derived.json'), json)
console.log({ samples: rounds.length, input: input.recorded, earlier: input.earlierFrameStamp.length, raw: verify })
