// node perf/kit/tabs.mjs build perf/out/tabs/a perf/out/tabs/baseline
// node perf/kit/tabs.mjs build perf/out/tabs/b
// node perf/kit/tabs.mjs ab perf/out/tabs/results tabs tab-bar tabs-hybrid tab-bar-hybrid
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwind from '@tailwindcss/vite'
import { tabScenarios } from '../fixtures/tabs/scenarios.mjs'
import { sleep } from '../lib/cdp.mjs'
import { runOnce, measuresOf } from './measure.mjs'
import { compare } from './stats.mjs'

const [mode, out, ...cases] = process.argv.slice(2)
if (mode === 'build') {
  // Accept a snapshot of an uncommitted source tree or a Git revision.
  const source = cases[0]
  const local = source && existsSync(source)
  const root = resolve('.').replaceAll('\\', '/') + '/'
  const loaded = new Set()
  const baseline = {
    name: 'base-tabs', enforce: 'pre',
    load(id) {
      if (!source || id.includes('?') || !id.startsWith(root + 'src/components/') || !/\.(ts|vue)$/.test(id)) return
      const file = id.slice(root.length)
      loaded.add(file)
      return local ? readFileSync(resolve(source, file), 'utf8')
        : execFileSync('git', ['show', source + ':' + file], { encoding: 'utf8' })
    },
  }
  await build({ root: 'perf/fixtures/tabs', configFile: false, plugins: [baseline, vue(), tailwind()],
    build: { outDir: resolve(out), emptyOutDir: false } })
  if (source) for (const file of ['engine.ts', 'GlassTravelLens.vue', 'paint-options.ts', 'tab-bar.ts', 'dom-snapshot.ts']) {
    assert.ok(loaded.has('src/components/upstream/' + file), file)
  }
  process.exit(0)
}

// The shared engine uploads its backdrop, front and reflections on distinct texture units.
// Count each without inspecting or synchronously reading a WebGL texture.
function layers() {
  const units = new WeakMap()
  const stats = window.layerStats = {
    back: 0, front: 0, reflection: 0, other: 0, text: 0,
    backMP: 0, frontMP: 0, reflectionMP: 0, otherMP: 0,
  }
  const gl = WebGL2RenderingContext.prototype
  const active = gl.activeTexture
  gl.activeTexture = function (unit) {
    units.set(this, unit - this.TEXTURE0)
    return active.call(this, unit)
  }
  for (const method of ['texImage2D', 'texSubImage2D']) {
    const send = gl[method]
    gl[method] = function (...args) {
      if (__kit.win.name === 'motion') {
        const unit = units.get(this) ?? 0
        const layer = unit === 0 ? 'back' : unit === 1 ? 'front' : unit === 2 || unit === 5 ? 'reflection' : 'other'
        stats[layer]++
        const offset = method === 'texImage2D' ? 3 : 4
        const source = args.at(-1)
        const area = args.length >= 9 ? args[offset] * args[offset + 1] : source.width * source.height
        stats[layer + 'MP'] += area / 1e6
      }
      return send.apply(this, args)
    }
  }
  const ctx = CanvasRenderingContext2D.prototype
  const text = ctx.fillText
  ctx.fillText = function (...args) {
    if (__kit.win.name === 'motion') stats.text++
    return text.apply(this, args)
  }
}

// Exercise the lens once before measuring. At rest a liquid Tabs has no WebGL draw.
async function prepare(tab) {
  const point = await tab.evaluate(`(() => {
    const r = document.querySelector('[aria-checked=true], [aria-current=page], [role=tab][aria-selected=true]').getBoundingClientRect()
    return [r.left + r.width / 2, r.top + r.height / 2]
  })()`)
  await tab.touch('touchStart', ...point)
  try {
    await tab.waitFor(`(() => {
      const lens = document.querySelector('main .bar-lens') || [...document.querySelectorAll('main canvas')].at(-1)
      return lens.width > 1 && parseFloat(lens.style.width) > 0 && __kit.win.n['g2d.drawImageGL'] > 0
    })()`, 60000)
  } finally {
    await tab.touch('touchEnd')
  }
  await sleep(1200)
  assert.deepEqual(await tab.evaluate('window.tabStats'), { changes: [], value: 'week' })
}

async function measure(page, side, round) {
  const run = await runOnce({
    url: 'http://127.0.0.1:' + (side === 'a' ? 5221 : 5222), page: { ...page, prepare },
    dpr: 2, cpu: 6, idleMs: 500, inject: ['(' + layers + ')()'],
    extra: `(() => {
      const gl = __kit.contexts.find(c => c.ref.deref())?.ref.deref()
      const info = gl?.getExtension('WEBGL_debug_renderer_info')
      return {path: location.pathname, layers:layerStats, viewport:[innerWidth,innerHeight,devicePixelRatio],
        renderer:info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL)}
    })()`,
  })
  const { viewport, layers: counts } = run.extra
  assert.equal(run.extra.path, page.path)
  assert.deepEqual(viewport, [393, 780, 2])
  assert.ok(run.verification.ok && !run.dump.hidden)
  assert.ok(run.dump.contexts.some(c => c.state === 'live') && !run.dump.contexts.some(c => c.state === 'lost'))
  assert.deepEqual(run.errors, [])
  assert.deepEqual(run.log, [])
  const m = measuresOf(run)
  const metrics = { ...counts, toDraw: m['input.toDraw'], toFrame: m['input.toFrame'], idleDraws: m['idle.draws'], idleUploads: m['idle.uploads'] }
  for (const key of ['uploads', 'uploadMP', 'uploadMs', 'mips', 'mipMP', 'mipMs', 'draws', 'shadedMP', 'shadedOffMP',
    'copies', 'copyMP', 'copyMs', 'draw2d', 'rects', 'styles', 'scriptSum', 'scriptMax', 'gapP95', 'gapMax', 'late']) {
    metrics[key] = m['motion.' + key]
  }
  assert.ok(metrics.draws > 0 && metrics.copies > 0)
  assert.equal(metrics.uploads, counts.back + counts.front + counts.reflection + counts.other)
  assert.ok(Math.abs(metrics.uploadMP - counts.backMP - counts.frontMP - counts.reflectionMP - counts.otherMP) < 0.002)
  for (const key of ['uploads', 'mips', 'uploadMP', 'draw2d', 'text', 'scriptSum']) metrics[key + 'PerCopy'] = metrics[key] / metrics.copies
  assert.ok(Object.values(metrics).every(Number.isFinite), JSON.stringify(metrics))
  return { id: page.slug, path: run.extra.path, side, round, viewport, renderer: run.extra.renderer,
    verification: run.verification, errors: run.errors, log: run.log, metrics }
}

assert.ok(['a', 'b', 'ab'].includes(mode) && cases.length)
const pages = cases.map(id => tabScenarios.find(p => p.slug === id))
assert.ok(pages.every(Boolean))
const sides = mode === 'ab' ? ['a', 'b'] : [mode]
mkdirSync(out, { recursive: true })
const servers = sides.map(side => spawn(process.execPath, ['perf/lib/serve.mjs', 'perf/out/tabs/' + side,
  side === 'a' ? '5221' : '5222'], { windowsHide: true, stdio: 'inherit' }))
try {
  await sleep(500)
  assert.ok(servers.every(p => p.exitCode === null))
  for (const page of pages) {
    const rows = []
    for (let round = 0; round < (mode === 'ab' ? 4 : 1); round++) {
      for (const side of round % 2 ? [...sides].reverse() : sides) {
        const row = await measure(page, side, round)
        rows.push(row)
        const { back, front, reflection, draws, copies, uploadMP } = row.metrics
        console.log(page.slug, round, side, { back, front, reflection, draws, copies, uploadMP })
      }
    }
    const samples = side => rows.filter(r => r.side === side).map(r => r.metrics)
    const comparison = mode === 'ab' ? compare(samples('a'), samples('b')) : undefined
    writeFileSync(resolve(out, page.slug + '.json'), JSON.stringify({ rows, comparison }, null, 2) + '\n')
  }
} finally {
  for (const server of servers) server.kill()
}
