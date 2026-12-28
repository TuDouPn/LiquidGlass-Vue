// Isolated production controls. Keep the first-stage engine identical on both sides.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwind from '@tailwindcss/vite'
import { sleep } from '../lib/cdp.mjs'
import { runOnce, measuresOf } from './measure.mjs'
import { GPU_PROBE } from './gpu.mjs'
import { pagesOf } from './pages.mjs'
import { compare, quantile, round as rounded } from './stats.mjs'

const [mode, out, ...cases] = process.argv.slice(2)
if (mode === 'build') {
  const files = new Map(['GlassSlider.vue', 'GlassSwitch.vue', 'GlassCheckbox.vue', 'GlassRadio.vue',
    'upstream/controls/glass/runtime.ts', 'upstream/controls/glass/draw.ts'].map(name => {
    const file = 'src/components/' + name
    return [resolve(file).replaceAll('\\', '/'), file]
  }))
  const loaded = new Set()
  const baseline = {
    name: 'base-controls', enforce: 'pre',
    load(id) {
      if (!cases[0] || !files.has(id)) return
      loaded.add(id)
      return execFileSync('git', ['show', cases[0] + ':' + files.get(id)], { encoding: 'utf8' })
    },
  }
  await build({ root: 'perf/fixtures/controls', configFile: false, plugins: [baseline, vue(), tailwind()],
    build: { outDir: resolve(out), emptyOutDir: false } })
  if (cases[0]) assert.equal(loaded.size, files.size)
  process.exit(0)
}

function scenario(id) {
  const [name, n, group] = id.split('-')
  const count = Number(n) || 1
  const page = { ...pagesOf(name)[0] }
  page.path = '/components/' + name + '?count=' + count + (group === 'all' ? '&sync' : '')
  page.settle = 450
  page.prepare = tab => tab.waitFor(`document.querySelectorAll('main canvas').length === ${name === 'radio' ? 3 : count} &&
    Array.from(document.querySelectorAll('main canvas')).every(c => c.style.visibility !== 'hidden' &&
      c.width === Math.round(parseFloat(c.style.width) * devicePixelRatio) &&
      c.height === Math.round(parseFloat(c.style.height) * devicePixelRatio))`)
  if (n) page.steps = [page.steps[0]]
  if (group === 'all' && count > 1) page.after = gpu ? 8500 : 4500
  return page
}

const gpu = mode === 'gpu'
async function measure(id, side, round) {
  const page = scenario(id)
  const run = await runOnce({
    url: 'http://127.0.0.1:' + (side === 'a' ? 5221 : 5222), page, dpr: 2, cpu: 6, idleMs: 450,
    inject: gpu ? [GPU_PROBE] : [],
    extra: `(async () => {
      ${gpu ? 'for (let i = 0; i < 120 && __gpu.dump().ctx.some(c => c.left); i++) await new Promise(requestAnimationFrame)' : ''}
      return {changes, checked: document.querySelectorAll('[aria-checked=true]').length,
      ${gpu ? 'timers: __gpu.dump(),' : ''}
      value: document.querySelector('input[type=range]')?.value,
      values: Array.from(document.querySelectorAll('main input[type=range]'), input => Number(input.value)),
      visible: Array.from(document.querySelectorAll('main canvas')).every(c => c.style.visibility !== 'hidden'),
      viewport: [innerWidth,innerHeight,devicePixelRatio]}
    })()`,
  })
  const m = measuresOf(run)
  const { changes, checked, value, values, visible, viewport } = run.extra
  assert.deepEqual(viewport, [393, 780, 2])
  assert.ok(visible && m['motion.draws'] > 0 && m['motion.copies'] > 0)
  assert.deepEqual(run.errors, [])
  assert.deepEqual(run.log, [])
  if (id.split('-')[0] === 'slider') {
    assert.ok(changes.length > 1 && Number(value) > 70 && Number(value) === changes.at(-1), JSON.stringify(run.extra))
    const count = Number(id.split('-')[1]) || 1
    assert.equal(values.length, count)
    assert.deepEqual(values, Array.from({ length: count }, (_, i) => i === 0 || id.endsWith('-all') ? Number(value) : 42))
  } else if (id === 'radio') assert.deepEqual(changes, ['one', 'three'])
  else {
    assert.deepEqual(changes, id.includes('-') ? [true] : [true, false])
    assert.equal(checked, id.endsWith('-all') ? Number(id.split('-')[1]) : id.includes('-') ? 1 : 0)
  }
  const metrics = {}
  for (const k of ['uploads', 'uploadMP', 'mips', 'draws', 'shadedMP', 'copies', 'copyMP', 'scriptSum', 'gapP95', 'gapMax', 'copyMs', 'uploadMs']) {
    metrics[k] = m['motion.' + k]
  }
  for (const k of ['uploadMP', 'shadedMP', 'copyMP', 'mips']) metrics[k + 'PerDraw'] = metrics[k] / metrics.draws
  metrics.toDraw = m['input.toDraw']
  // The fixed wait after a 30-switch press includes thousands of idle rAFs.
  // Preserve gapP95 for continuity. Also separate intervals in which the
  // controls actually submitted output, and retain their raw durations.
  const motion = run.dump.wins.find(w => w.name === 'motion')
  const active = motion.frames.filter(f => f.n['g2d.drawImageGL'])
  assert.ok(active.length > 0)
  const gaps = active.map(f => f.gap)
  metrics.activeGapMedian = rounded(quantile(gaps, 0.5), 3)
  metrics.activeGapP95 = rounded(quantile(gaps, 0.95), 3)
  metrics.activeGapMax = rounded(Math.max(...gaps), 3)
  metrics.copyMsPerCopy = metrics.copyMs / metrics.copies
  metrics.uploadMPPerCopy = metrics.uploadMP / metrics.copies
  metrics.toFrame = m['input.toFrame']
  const intervals = {
    total: motion.frames.length,
    copies: active.map(f => [rounded(f.ts - motion.t0, 3), rounded(f.gap, 3), f.n['g2d.drawImageGL']]),
  }
  if (gpu) {
    const { ctx } = run.extra.timers
    assert.equal(ctx.length, 1)
    const { ext, disjoint, left, sums, counts } = ctx[0]
    assert.ok(ext && !disjoint && !left, JSON.stringify(ctx[0]))
    assert.equal(counts['motion drawArrays'], metrics.draws)
    metrics.gpuDrawMs = sums['motion drawArrays']
    metrics.gpuMipMs = sums['motion generateMipmap']
    metrics.gpuUploadMs = (sums['motion texImage2D'] ?? 0) + (sums['motion texSubImage2D'] ?? 0)
    metrics.gpuDrawUsEach = metrics.gpuDrawMs * 1000 / metrics.draws
  }
  assert.ok(Object.values(metrics).every(Number.isFinite))
  return { id, side, round, ...run.extra, errors: run.errors, log: run.log, metrics, intervals }
}

assert.ok(['a', 'b', 'ab', 'gpu'].includes(mode) && cases.length)
assert.ok(cases.every(id => /^(radio|(slider|switch|checkbox)(-(1|8|10|24|30)-(one|all))?)$/.test(id)))
const sides = mode === 'ab' || gpu ? ['a', 'b'] : [mode]
mkdirSync(out, { recursive: true })
const servers = sides.map(side => spawn(process.execPath, ['perf/lib/serve.mjs', 'perf/out/controls/' + side, side === 'a' ? '5221' : '5222'], { windowsHide: true, stdio: 'inherit' }))
try {
  await sleep(500)
  assert.ok(servers.every(p => p.exitCode === null))
  for (const id of cases) {
    const rows = []
    for (let round = 0; round < (sides.length === 2 ? 4 : 1); round++) {
      for (const side of round % 2 ? [...sides].reverse() : sides) {
        const row = await measure(id, side, round)
        rows.push(row)
        const { uploads, draws, shadedMP, copyMP } = row.metrics
        console.log(id, round, side, { uploads, draws, shadedMP, copyMP })
      }
    }
    const samples = side => rows.filter(r => r.side === side).map(r => r.metrics)
    const comparison = sides.length === 2 ? compare(samples('a'), samples('b')) : undefined
    writeFileSync(resolve(out, (gpu ? 'gpu-' : '') + id + '.json'), JSON.stringify({ rows, comparison }, null, 2) + '\n')
  }
} finally {
  for (const server of servers) server.kill()
}
