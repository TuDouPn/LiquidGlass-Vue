// Run separately from perf:ab. Track actual drag deliveries and the next
// submitted copy to the main Slider canvas, excluding other views' GL draws.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { runOnce } from './measure.mjs'
import { pageOf } from './pages.mjs'
import { compare, median, quantile } from './stats.mjs'

function observe() {
  const root = document.querySelector('.docs-primary .demo-stage')
  const canvas = root.querySelector('[data-slot=slider-track] canvas')
  const input = root.querySelector('[role=slider]')
  const events = []
  let id, next = 0
  const initial = Number(input.value)
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
    window.addEventListener(type, e => {
      if (!e.isTrusted) return
      if (type === 'pointerdown' && root.contains(e.target)) id = e.pointerId
      if (e.pointerId !== id) return
      events.push({ type, stamp: e.timeStamp, received: performance.now() })
      if (type === 'pointerup' || type === 'pointercancel') id = undefined
    }, { capture: true, passive: true })
  }
  const ctx = canvas.getContext('2d')
  const draw = ctx.drawImage
  ctx.drawImage = function (...args) {
    const result = draw.apply(this, args)
    if (next < events.length) {
      const submitted = performance.now()
      while (next < events.length) events[next++].submitted = submitted
    }
    return result
  }
  window.dragReport = () => ({ initial, value: Number(input.value), events, connected: canvas.isConnected })
}

const [a, b, out, rounds = '4'] = process.argv.slice(2)
if (!a || !b || !out || !Number.isInteger(+rounds) || +rounds < 1) throw new Error('Expected <a> <b> <folder> [rounds]')
mkdirSync(out, { recursive: true })
const runs = { a: [], b: [] }
const page = { ...pageOf('slider'), prepare: tab => tab.evaluate('(' + observe + ')()') }
for (let i = 0; i < +rounds; i++) {
  for (const side of i % 2 ? ['b', 'a'] : ['a', 'b']) {
    const url = side === 'a' ? a : b
    const { extra, errors, log, dump, cpu, dpr } = await runOnce({ url, page, extra: 'dragReport()' })
    const { events, initial, value, connected } = extra
    assert.deepEqual(errors, [])
    assert.deepEqual(log, [])
    assert.ok(dump.contexts.length && dump.contexts.every(c => c.state === 'live'))
    assert.ok(connected && initial === 40 && value > 60)
    assert.equal(events[0]?.type, 'pointerdown')
    assert.equal(events.at(-1)?.type, 'pointerup')
    const moves = events.slice(1, -1)
    assert.ok(moves.length && moves.every(e => e.type === 'pointermove'))
    assert.ok(events.every(e => e.submitted >= e.received))
    const waits = moves.map(e => e.submitted - e.stamp)
    const measures = {
      downToCopy: events[0].submitted - events[0].stamp,
      moveToCopy: median(waits),
      moveToCopyP95: quantile(waits, 0.95),
      moveToCapture: median(moves.map(e => e.received - e.stamp)),
      captureToCopy: median(moves.map(e => e.submitted - e.received)),
    }
    runs[side].push(measures)
    writeFileSync(path.join(out, side + i + '.json'), JSON.stringify({ url, cpu, dpr, ...extra, measures, errors, log }, null, 2))
    console.log(side, i, moves.length, value, measures)
  }
}
const result = compare(runs.a, runs.b)
writeFileSync(path.join(out, 'summary.json'), JSON.stringify(result, null, 2))
console.table(result)
