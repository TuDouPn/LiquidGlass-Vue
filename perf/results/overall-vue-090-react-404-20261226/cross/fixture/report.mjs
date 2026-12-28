import { strict as assert } from 'node:assert'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { compare, round } from '../../../kit/stats.mjs'

const scenarios = ['slider','switch','checkbox','tabs','many','button','cards','gather','bar','select8','select40','select80','sweep']
const root = new URL('.', import.meta.url)
const output = new URL('../../../results/overall-vue-090-react-404-20261226/cross/', root)
const group = process.argv[2] ?? 'all'
if (!/^[a-z0-9-]+$/.test(group) || group.startsWith('pilot')) throw Error('Invalid result group')
const rows = [], renderers = new Set(), outcomes = {}
const counts = { runs: 0, errors: 0, lost: 0, bad: 0, idleDraws: 0 }
const summary = { ab: {}, cb: {}, ca: {} }

function motionMetrics(w) {
  const active = w.frames.filter(f => f.n['gl.drawArrays'] > 0)
  const presses = w.inputs.filter(e => e.type === 'pointerdown')
  const m = {
    'motion.active': active.length,
    'motion.areaMP': round(((w.px['gl.shaded'] || 0) + (w.px['gl.shadedOffscreen'] || 0)) / 1e6, 4),
    'motion.glBlits': w.n['gl.blitFramebuffer'] || 0,
    'motion.windowMs': round(w.t1 - w.t0, 2),
    'motion.programWait': round(w.ms['sync.getProgramParameter'] || 0, 2),
    'motion.pointerGap': presses.length === 2 ? round(presses[1].ts - presses[0].ts, 2) : null,
  }
  for (const [label, keys] of Object.entries({
    copy: ['g2d.drawImageGL'], upload: ['gl.texImage2D','gl.texSubImage2D'], area: ['gl.shaded','gl.shadedOffscreen'],
  })) {
    const px = active.reduce((sum, f) => sum + keys.reduce((p, k) => p + (f.px[k] || 0), 0), 0)
    m['frame.' + label + 'KP'] = active.length ? round(px / active.length / 1000, 4) : null
  }
  return m
}

for (const scenario of scenarios) {
  const runs = { a: [], b: [], c: [] }
  outcomes[scenario] = []
  for (let i = 0; i < 4; i++) {
    const order = i % 2 ? 'CBA' : 'ABC'
    for (const side of order.toLowerCase()) {
      const name = scenario + '-' + i + side
      const r = JSON.parse(readFileSync(new URL(group + '/' + name + '.json', root)))
      const { before, after, painted } = r.extra
      const w = r.dump.wins.find(v => v.name === 'motion')
      const metrics = { ...r.measures, ...motionMetrics(w) }
      assert.equal(r.page, scenario, name)
      assert.equal(after.kind, scenario, name)
      assert.equal(after.viewport.join(), '393,780,2')
      assert.equal(r.cpu, 6)
      assert.equal(r.dpr, 2)
      assert.ok(r.ok && !r.dump.hidden && metrics['motion.draws'] > 0, name)
      if (scenario === 'many') assert.equal(painted.filter(Boolean).length, 10)
      if (scenario === 'slider') assert.equal(after.history.at(-1), 83)
      if (scenario.startsWith('select')) assert.ok(after.panel === Number(scenario.slice(6)) && after.history.join() === '2')
      if (scenario === 'cards') assert.equal(after.y - before.y, 1200)
      if (['sweep', 'gather'].includes(scenario)) assert.ok(after.started && after.history.length === 1 && after.overlays === 0)
      counts.runs++
      counts.errors += r.log.length + r.errors.length
      counts.lost += r.dump.contexts.filter(c => c.state === 'lost').length
      counts.bad += Number(!r.ok)
      counts.idleDraws += r.measures['idle.draws']
      renderers.add(r.gpu)
      const identity = { scenario, round: i + 1, order, side, valid: r.ok }
      rows.push({
        ...identity, started: after.started, overlays: after.overlays,
        contextMs: r.dump.contexts[0]?.t, compileMs: round(r.dump.first.compile, 2),
        viewport: after.viewport.join('x'), width: after.main[2], height: after.main[3],
        action: after.history.join('/'), scroll: after.y - before.y, painted: painted.filter(Boolean).length,
        options: after.panel, ...metrics,
      })
      outcomes[scenario].push({
        ...identity, initial: before.main, canvasAfter: after.canvases, painted,
        action: after.history, optionCount: after.panel, scroll: after.y - before.y,
        started: after.started, overlays: after.overlays, bodyCanvases: after.snapshots,
        contexts: r.dump.contexts.map(c => [c.type, c.state, c.t]), inputs: w.inputs,
        programWait: metrics['motion.programWait'],
      })
      runs[side].push(metrics)
    }
  }
  for (const pair of Object.keys(summary)) {
    const c = compare(runs[pair[0]], runs[pair[1]])
    for (const k of ['motion.gapP95','motion.gapMax','motion.late','motion.uploadMP','motion.copyMP','motion.active','motion.areaMP']) {
      assert.equal(c[k].n, 4, scenario + '/' + k)
    }
    for (const k of ['motion.active','motion.frames','motion.windowMs','motion.draws','motion.copies','motion.glBlits','ctx.live','ctx.asked']) {
      if (c[k]) c[k].interpretation = 'count'
    }
    summary[pair][scenario] = c
  }
}
assert.equal(renderers.size, 1)
assert.equal(counts.runs, scenarios.length * 12)
assert.equal(counts.errors + counts.lost + counts.bad, 0)
console.log(counts, [...renderers])
const keys = [...new Set(rows.flatMap(r => Object.keys(r)))]
const csv = value => /[,"\r\n]/.test(value) ? '"' + String(value).replaceAll('"', '""') + '"' : value ?? ''
mkdirSync(output, { recursive: true })
writeFileSync(new URL('rounds.csv', output), [keys.join(','), ...rows.map(r => keys.map(k => csv(r[k])).join(','))].join('\n') + '\n')
writeFileSync(new URL('validation.json', output), JSON.stringify({ counts, renderers: [...renderers], outcomes }, null, 2) + '\n')
writeFileSync(new URL('comparison.json', output), JSON.stringify(summary, null, 2) + '\n')
