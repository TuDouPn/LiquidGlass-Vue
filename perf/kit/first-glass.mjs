// Cold production draws of the trigger and popup canvas, timed independently.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { spawn, execFileSync } from 'node:child_process'
import { build } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwind from '@tailwindcss/vite'
import { launch, openTab, PHONE, sleep } from '../lib/cdp.mjs'
import { perform } from './pages.mjs'
import { compare } from './stats.mjs'

const [mode, out, ...pages] = process.argv.slice(2)
if (mode === 'build') {
  // Reuse the exact same fixture, styles and dependencies on both sides.
  const revision = pages[0]
  const baselineFiles = new Map(['upstream/engine.ts', 'upstream/GlassLayer.vue', 'upstream/popup.ts', 'GlassSelect.vue'].map(name => {
    const file = 'src/components/' + name
    return [resolve(file).replaceAll('\\', '/'), file]
  }))
  const loaded = new Set()
  const baseline = {
    name: 'baseline',
    enforce: 'pre',
    load(id) {
      const file = baselineFiles.get(id)
      if (!revision || !file) return
      loaded.add(id)
      return execFileSync('git', ['show', revision + ':' + file], { encoding: 'utf8' })
    },
  }
  await build({ root: 'perf/fixtures/first-glass', configFile: false, plugins: [baseline, vue(), tailwind()],
    build: { outDir: resolve(out), emptyOutDir: false } })
  if (revision) assert.equal(loaded.size, baselineFiles.size, 'Not all baseline files were resolved')
  process.exit(0)
}

function observe() {
  const stats = window.timing = { links: [] }
  const now = () => performance.now()
  const contexts = []
  const gl = WebGL2RenderingContext.prototype
  const submit = gl.shaderSource
  let source = ''
  gl.shaderSource = function (shader, text) {
    source = text
    return submit.call(this, shader, text)
  }
  const link = gl.linkProgram
  const programs = new WeakMap()
  gl.linkProgram = function (p) {
    const entry = { parts: source.match(/#define \w+/g) || [], start: now(), polls: 0 }
    programs.set(p, entry)
    stats.links.push(entry)
    if (!contexts.includes(this)) contexts.push(this)
    return link.call(this, p)
  }
  const query = gl.getProgramParameter
  gl.getProgramParameter = function (p, key) {
    const value = query.call(this, p, key)
    const entry = programs.get(p)
    if (entry && key === 0x91b1) entry.polls++ // COMPLETION_STATUS_KHR. Do not issue extra queries.
    if (entry && key === this.LINK_STATUS) entry.linked ??= now()
    return value
  }
  window.checkGL = () => contexts.map(gl => gl.isContextLost() ? -1 : gl.getError())
  const draw = CanvasRenderingContext2D.prototype.drawImage
  CanvasRenderingContext2D.prototype.drawImage = function (source, ...args) {
    const ret = draw.call(this, source, ...args)
    if (source instanceof HTMLCanvasElement && this.canvas.isConnected) {
      if (!stats.panel && this.canvas.closest('[data-glass-popup]')) stats.panel = now()
      if (!stats.trigger && this.canvas.parentElement?.matches('[data-glass-host]')) stats.trigger = now()
    }
    return ret
  }
  document.addEventListener('pointerdown', e => {
    if (stats.down) return
    stats.down = e.timeStamp
    if (!e.target.closest('[role=combobox]')) return
    function check() {
      const option = document.querySelectorAll('[role=option]')[1]
      if (option) stats.dom ??= now()
      if (!stats.visible && option?.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && option.textContent.includes('City 2')) stats.visible = now()
      const list = option?.closest('[role=listbox]')
      if (stats.visible && list && getComputedStyle(list).overflowY === 'auto') stats.unlock = now()
      else requestAnimationFrame(check)
    }
    requestAnimationFrame(check)
  }, true)
  document.addEventListener('click', () => { stats.click ??= now() }, true)
  new PerformanceObserver(list => {
    for (const { duration } of list.getEntries()) stats.longest = Math.max(stats.longest || 0, duration)
  }).observe({ type: 'longtask', buffered: true })
}

async function run(side, page) {
  const browser = await launch({ flags: ['--disable-extensions'] })
  try {
    const version = (await browser.send('Browser.getVersion')).product
    const gpu = (await browser.send('SystemInfo.getInfo')).gpu.auxAttributes.glRenderer
    assert.ok(gpu && !/swiftshader|basic render|llvmpipe/i.test(gpu))
    const tab = await openTab(browser, { phone: { ...PHONE, dpr: 2 }, inject: ['(' + observe + ')()'] })
    const log = []
    tab.on('Runtime.exceptionThrown', e => log.push(e.exceptionDetails.text))
    tab.on('Runtime.consoleAPICalled', e => { if (/warning|error/.test(e.type)) log.push(e.args.map(a => a.value)) })
    await tab.send('Log.enable')
    tab.on('Log.entryAdded', e => { if (/warning|error/.test(e.entry.level)) log.push(e.entry.text) })
    await tab.throttle(6)
    const button = page === 'button'
    await tab.goto('http://127.0.0.1:' + (side === 'a' ? 5221 : 5222) + '/components/' + page)
    await tab.waitFor('timing.trigger && document.querySelector("[data-glass-ready]")', 90000)
    await sleep(300)
    const tap = (sel, nth = 0) => perform(tab, { steps: [['tap', { sel, nth, page: true }]] })
    await tap(button ? 'button' : '[role=combobox]')
    if (!button) {
      await tab.waitFor('timing.panel && timing.unlock', 120000)
      await sleep(900)
    }
    const result = await tab.evaluate(`(() => {
      const c = document.querySelector('${button ? 'button canvas' : '[data-glass-popup] canvas'}')
      const ctx = new OffscreenCanvas(c.width, c.height).getContext('2d')
      ctx.drawImage(c, 0, 0)
      const pixels = ctx.getImageData(0, 0, c.width, c.height).data
      return { ...timing, viewport: [innerWidth, innerHeight, devicePixelRatio],
        painted: pixels.some((p,i) => i % 4 === 3 && p), size: [c.width, c.height],
        options: document.querySelectorAll('[role=option]').length }
    })()`)
    if (!button) {
      assert.equal(result.options, Number(page.slice(6)) || 8)
      await tap('[role=option]', 1)
      await tab.waitFor('document.querySelector("[role=combobox]").textContent.includes("City 2")')
    }
    await sleep(700)
    result.actions = await tab.evaluate('window.actions')
    result.gl = await tab.evaluate('checkGL()')
    assert.deepEqual(result.actions, [button ? 'clicked' : '2'])
    assert.deepEqual(result.viewport, [393, 780, 2])
    assert.ok(result.painted && result.gl.length && result.gl.every(x => x === 0))
    assert.deepEqual(log, [])
    const metrics = { trigger: result.trigger, longest: result.longest || 0 }
    if (button) metrics.click = result.click - result.down
    else {
      metrics.dom = result.dom - result.down
      metrics.visible = result.visible - result.down
      metrics.unlock = result.unlock - result.down
      metrics.panel = result.panel - result.down
    }
    assert.ok(Object.values(metrics).every(x => Number.isFinite(x) && x >= 0))
    return { side, page, version, gpu, ...result, log, metrics }
  } finally {
    await browser.close()
  }
}
assert.ok(['a', 'b', 'ab'].includes(mode) && pages.length && pages.every(page => ['button', 'select', 'select40', 'select80'].includes(page)))
mkdirSync(out, { recursive: true })
const sides = mode === 'ab' ? ['a', 'b'] : [mode]
const servers = sides.map(side => spawn(process.execPath, ['perf/lib/serve.mjs', 'perf/out/first/' + side, side === 'a' ? '5221' : '5222'], { windowsHide: true, stdio: 'inherit' }))
try {
  await sleep(500)
  assert.ok(servers.every(s => s.exitCode === null))
  for (const page of pages) {
    const samples = { a: [], b: [] }
    for (let i = 0; i < (mode === 'ab' ? 4 : 1); i++) {
      for (const side of i % 2 ? [...sides].reverse() : sides) {
        const result = await run(side, page)
        samples[side].push(result.metrics)
        writeFileSync(resolve(out, page + '-' + i + side + '.json'), JSON.stringify(result, null, 2))
        console.log(page, i, side, result.metrics, result.links)
      }
    }
    if (mode === 'ab') writeFileSync(resolve(out, page + '-comparison.json'), JSON.stringify(compare(samples.a, samples.b), null, 2))
  }
} finally {
  for (const server of servers) server.kill()
}

