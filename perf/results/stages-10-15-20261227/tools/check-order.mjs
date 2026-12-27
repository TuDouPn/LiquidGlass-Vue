// Split the strict "draw/upload counts or order" diagnostic into independent invariants.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve, join } from 'node:path'
import { decodePng } from '../../../lib/png.mjs'

for (const name of process.argv.slice(2)) {
  assert.match(name, /^[\w-]+$/)
  const dir = resolve(import.meta.dirname, '../12', name)
  const load = f => JSON.parse(readFileSync(join(dir, f + '.json')))
  const result = {}
  for (const [mode, stats] of Object.entries(load('comparison'))) {
    const runs = ['a', 'b'].map(side => {
      const prefix = side + '-' + mode
      const data = load(prefix)
      assert.equal(data.glError, 0)
      assert.equal(data.lost, false)
      assert.deepEqual(data.errors, [])
      assert.deepEqual(data.rectErrors, [])
      assert.equal(data.frames.length, stats.frames)
      assert.equal(data.shots.length, stats.shots)
      for (const { action, i, hash } of data.shots) {
        const image = decodePng(readFileSync(join(dir, [prefix, action, i].join('-') + '.png')))
        assert.equal(createHash('sha256').update(image.data).digest('hex'), hash)
      }
      return data
    })
    const [a, b] = runs
    assert.deepEqual(a.shots, b.shots)
    const changes = []
    let hashes = 0
    const targets = frame => frame.copies.map(c => c.index)
    const sizes = frame => frame.copies.map(c => [c.index, c.width, c.height].join('/')).sort()
    for (const [i, f] of a.frames.entries()) {
      const g = b.frames[i]
      assert.equal(f.action, g.action)
      assert.equal(f.i, g.i)
      assert.equal(f.dpr, g.dpr)
      assert.deepEqual(f.checked, g.checked)
      assert.deepEqual(f.pixels, g.pixels)
      assert.equal(f.pixels.length, 6)
      hashes += f.pixels.length
      assert.equal(f.uploads, g.uploads)
      assert.equal(f.draws, g.draws)
      assert.equal(f.draws, f.copies.length)
      assert.equal(g.draws, g.copies.length)
      assert.deepEqual(sizes(f), sizes(g))
      const first = targets(f), second = targets(g)
      if (String(first) !== String(second)) changes.push([f.action, f.i, first, second])
    }
    assert.equal(hashes, stats.hashes)
    assert.deepEqual(stats.differences, changes.map(([action, i]) => [action, i, 'draw/upload counts or order']))
    assert.ok(stats.b.area < stats.a.area && stats.a.fullArea === stats.b.fullArea)
    result[mode] = { frames: stats.frames, matchingHashes: hashes, matchingScreenshots: a.shots.length,
      matchingCountsAndTargets: true, differentOrder: changes.length, changes }
    console.log(name, mode, hashes, 'matching canvas hashes,', a.shots.length, 'matching screenshots,', changes.length, 'order changes')
  }
  writeFileSync(join(dir, 'order.json'), JSON.stringify(result, null, 2) + '\n')
}
