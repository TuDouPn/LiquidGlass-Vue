// Run at repository root. One production SPA tab, two stop conditions.
// node perf/kit/soak.mjs --base http://127.0.0.1:5222 --out perf/out/long-run --cycles 10 --seconds 600
// Smoke: --cycles 1 --seconds 0. Set --cpu 1 for an unthrottled soak.
import assert from 'node:assert/strict'
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const tool = path => import(pathToFileURL(resolve('perf', path)).href)
const { PHONE, launch, openTab, sleep } = await tool('lib/cdp.mjs')
const { centre, perform } = await tool('kit/pages.mjs')
const { median, round } = await tool('kit/stats.mjs')
const argv = process.argv.slice(2)
const arg = (key, fallback) => argv.includes('--' + key) ? argv[argv.indexOf('--' + key) + 1] : fallback
const base = new URL(arg('base', arg('url', 'http://127.0.0.1:5222'))).origin
const out = resolve(arg('out', 'perf/out/long-run'))
const minCycles = Number(arg('cycles', '10'))
const minSeconds = Number(arg('seconds', '600'))
const cpu = Number(arg('cpu', '6'))
const idleMs = Number(arg('idle-ms', '2800'))
const gc = !argv.includes('--no-gc')
assert.ok(Number.isInteger(minCycles) && minCycles > 0 && Number.isFinite(minSeconds) && minSeconds >= 0)
assert.ok(Number.isFinite(cpu) && cpu >= 1 && Number.isFinite(idleMs) && idleMs >= 2100)
mkdirSync(out, { recursive: true })
const sessionStart = performance.now()
const now = () => new Date().toISOString()
const stamp = () => ({ utc: now(), ms: round(performance.now() - sessionStart, 1) })
const save = (file, data) => writeFileSync(join(out, file), JSON.stringify(data, null, 2) + '\n')
const journal = join(out, 'events.jsonl')
writeFileSync(journal, '')
const write = data => appendFileSync(journal, JSON.stringify({ ...stamp(), ...data }) + '\n')

// No measurement history in the tab. Native objects may outlive their views
// and are never held strongly by the probe. The only iterable records store
// counters, primitive IDs and WeakRefs, pruned at each checkpoint.
function probe() {
  localStorage.setItem('liquidglass-vue-theme', 'light')
  const contextFor = new WeakMap()
  const contexts = new Set()
  const objects = new WeakMap()
  const active = new Set()
  const webgl = new WeakSet()
  const counters = {}
  const copies = new WeakMap()
  const pending = new WeakMap()
  const views = new WeakMap()
  const canvasIDs = new WeakMap()
  let serial = 0, contextCount = 0, lost = 0, restored = 0
  const lostOne = () => lost++
  const restoredOne = () => restored++
  const canvasID = canvas => {
    if (!canvasIDs.has(canvas)) canvasIDs.set(canvas, ++serial)
    return canvasIDs.get(canvas)
  }
  const handle = gl => {
    let record = contextFor.get(gl)
    if (!record) {
      record = { id: ++contextCount, ref: new WeakRef(gl), unit: gl.TEXTURE0, bound: new Map() }
      contextFor.set(gl, record)
      contexts.add(record)
      webgl.add(gl.canvas)
      gl.canvas.addEventListener('webglcontextlost', lostOne)
      gl.canvas.addEventListener('webglcontextrestored', restoredOne)
    }
    return record
  }
  for (const Canvas of [window.HTMLCanvasElement, window.OffscreenCanvas]) {
    if (!Canvas) continue
    const get = Canvas.prototype.getContext
    Canvas.prototype.getContext = function (name, ...args) {
      const ctx = get.call(this, name, ...args)
      if (ctx && /webgl/i.test(name)) handle(ctx)
      return ctx
    }
  }
  const types = ['Texture', 'Buffer', 'Framebuffer', 'Renderbuffer', 'Shader', 'Program',
    'VertexArray', 'Sampler', 'Query', 'TransformFeedback', 'Sync']
  for (const type of types) {
    counters[type] = { created: 0, deleted: 0, collected: 0, failed: 0, unmatchedDeletes: 0 }
  }
  for (const GL of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!GL) continue
    const proto = GL.prototype
    for (const type of types) {
      const create = type === 'Sync' ? 'fenceSync' : 'create' + type
      const destroy = 'delete' + type
      const make = proto[create], remove = proto[destroy]
      if (!make || !remove) continue
      const counts = counters[type]
      proto[create] = function (...args) {
        const obj = make.apply(this, args)
        if (!obj) counts.failed++
        else {
          const record = { id: ++serial, type, context: handle(this).id, ref: new WeakRef(obj), pixels: 0 }
          active.add(record)
          objects.set(obj, record)
          counts.created++
        }
        return obj
      }
      proto[destroy] = function (obj) {
        const answer = remove.call(this, obj)
        if (obj) {
          const record = objects.get(obj)
          if (record && record.context === handle(this).id && active.delete(record)) counts.deleted++
          else counts.unmatchedDeletes++
        }
        return answer
      }
    }
    const activate = proto.activeTexture, bind = proto.bindTexture
    proto.activeTexture = function (unit) {
      handle(this).unit = unit
      return activate.call(this, unit)
    }
    proto.bindTexture = function (target, texture) {
      if (target === this.TEXTURE_2D) {
        const c = handle(this)
        c.bound.set(c.unit, texture ? objects.get(texture) : undefined)
      }
      return bind.call(this, target, texture)
    }
    for (const method of ['texStorage2D', 'texImage2D', 'texSubImage2D']) {
      const native = proto[method]
      if (!native) continue
      proto[method] = function (...args) {
        const result = native.apply(this, args)
        if (args[0] !== this.TEXTURE_2D) return result
        const context = handle(this)
        const texture = context.bound.get(context.unit)
        const source = args.at(-1)
        if (texture && (method === 'texStorage2D' || (method === 'texImage2D' && args[1] === 0))) {
          texture.pixels = args.length >= 9 || method === 'texStorage2D' ? args[3] * args[4] :
            (source?.videoWidth || source?.naturalWidth || source?.width || 0) * (source?.videoHeight || source?.naturalHeight || source?.height || 0)
        }
        if (context.unit === this.TEXTURE0 && source instanceof HTMLCanvasElement) {
          const snapshot = copies.get(source)
          if (snapshot) pending.set(this.canvas, { ...snapshot, texture: texture?.id })
          else pending.delete(this.canvas)
        }
        return result
      }
    }
  }
  const canvas = CanvasRenderingContext2D.prototype
  const draw = canvas.drawImage
  canvas.drawImage = function (source, ...args) {
    const result = draw.call(this, source, ...args)
    if (!(source instanceof HTMLCanvasElement)) return result
    if (!this.canvas.isConnected) {
      if (args.length === 2 && !source.isConnected && !webgl.has(source)) {
        copies.set(this.canvas, { id: canvasID(source), ref: new WeakRef(source) })
      }
    } else if (webgl.has(source)) {
      let view = views.get(this.canvas)
      if (!view) views.set(this.canvas, view = { paints: 0 })
      view.paints++
      if (pending.has(source)) {
        view.snapshot = pending.get(source)
        pending.delete(source)
      }
    }
    return result
  }
  const visible = el => {
    const r = el.getBoundingClientRect()
    if (!r.width || !r.height || r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) return false
    return el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true }) ?? true
  }
  const button = () => document.querySelector('.docs-primary .demo-stage button[aria-pressed]')
  const target = (pixels = false) => {
    const host = button()
    const c = host?.querySelector('canvas')
    if (!c) return null
    const info = views.get(c)
    const snapshot = info?.snapshot?.ref.deref()
    let filled
    if (pixels && c.width && c.height) {
      const copy = document.createElement('canvas')
      copy.width = c.width
      copy.height = c.height
      const reader = copy.getContext('2d', { willReadFrequently: true })
      draw.call(reader, c, 0, 0)
      const data = reader.getImageData(0, 0, c.width, c.height).data
      filled = 0
      for (let i = 3; i < data.length; i += 4) if (data[i]) filled++
      copy.width = copy.height = 0
    }
    return {
      at: performance.now(), visible: visible(host), ready: host.hasAttribute('data-glass-ready'),
      id: canvasID(c), width: c.width, height: c.height, paints: info?.paints ?? 0, filled,
      snapshot: info?.snapshot && { id: info.snapshot.id, texture: info.snapshot.texture,
        width: snapshot?.width ?? 0, height: snapshot?.height ?? 0, collected: !snapshot },
      deletedTextures: counters.Texture.deleted, scrollY,
    }
  }
  const leave = () => new Promise((resolve, reject) => {
    const host = button()
    const requested = performance.now()
    const observer = new IntersectionObserver(entries => {
      if (entries.at(-1).isIntersecting) return
      observer.disconnect()
      clearTimeout(timer)
      resolve({ requested, notified: performance.now(), eventTime: entries.at(-1).time })
    })
    const timer = setTimeout(() => { observer.disconnect(); reject(new Error('Button never left viewport')) }, 9000)
    observer.observe(host)
    let p = host.parentElement
    while (p && !(p.scrollHeight > p.clientHeight && /auto|scroll/.test(getComputedStyle(p).overflowY))) p = p.parentElement
    ;(p ?? document.scrollingElement).scrollBy({ top: 1350, behavior: 'instant' })
  })
  const snapshot = () => {
    const gl = { requested: contextCount, lost, restored, contexts: [], errors: [], resources: {}, texturePixels: 0 }
    for (const record of contexts) {
      const context = record.ref.deref()
      if (!context) { contexts.delete(record); continue }
      const lostNow = context.isContextLost()
      gl.contexts.push({ id: record.id, lost: lostNow, width: context.drawingBufferWidth, height: context.drawingBufferHeight })
      for (let i = 0; i < 32; i++) {
        const error = context.getError()
        if (!error) break
        gl.errors.push({ context: record.id, error })
      }
    }
    for (const record of active) {
      if (!record.ref.deref()) {
        active.delete(record)
        counters[record.type].collected++
      } else if (record.type === 'Texture') gl.texturePixels += record.pixels
    }
    for (const [type, counts] of Object.entries(counters)) {
      gl.resources[type] = { ...counts, balance: counts.created - counts.deleted,
        liveHandles: counts.created - counts.deleted - counts.collected }
    }
    const list = Array.from(document.querySelectorAll('canvas'), el => ({
      id: canvasID(el), width: el.width, height: el.height, visible: visible(el), role: el.closest('[data-stage]')?.dataset.stage,
    }))
    const shown = list.filter(c => c.visible)
    const area = cells => cells.reduce((sum, c) => sum + c.width * c.height, 0)
    return {
      timeOrigin: performance.timeOrigin, time: performance.now(), path: location.pathname, title: document.title,
      theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
      lang: document.documentElement.lang, viewport: [innerWidth, innerHeight, devicePixelRatio],
      hidden: document.hidden, scrollY, historyLength: history.length,
      mountedElements: document.querySelectorAll('*').length,
      mountedHosts: document.querySelectorAll('[data-glass-host]').length,
      visiblePopups: Array.from(document.querySelectorAll('[data-glass-popup]')).filter(visible).length,
      canvas: { mounted: list.length, visible: shown.length, pixels: area(list), visiblePixels: area(shown), list },
      gl, button: target(),
    }
  }
  window.__soak = { target, leave, snapshot }
}

const report = {
  started: now(), base, config: { minCycles, minSeconds, cpu, idleMs, gc, viewport: [393, 780, 2] },
  notes: [
    'The minimum count and elapsed time both start after the cold Button checkpoint.',
    'All checkpoints use the same light Button page with the Hybrid control and no open popup.',
    'Counts are successful GL creation calls and matched explicit deletions. Collected wrappers are sampled separately via WeakRef.',
    'Live handles and level-zero 2D texture pixels are estimates, not driver allocation measurements.',
    'The probe attaches two context event listeners per GL canvas. No GC is forced during interaction.',
    'Per-cycle data are archived separately. Positive deltas alone are insufficient evidence of a leak.',
  ],
  cycles: [], errors: [], warnings: [], status: 'running',
}
let browser, tab, timeOrigin, runStart, cycle = 0, phase = 'initial', activeRun
const evaluate = expression => tab.evaluate(expression)
const wait = (condition, ms = 10000) => tab.waitFor(condition, ms)
const select = selector => 'document.querySelector(' + JSON.stringify(selector) + ')'
const primary = '.docs-primary .demo-stage '
const host = select(primary + 'button[aria-pressed]')
const combo = select(primary + '[role=combobox]')
const sliderValue = 'Number(' + select(primary + '[role=slider]') + '.value)'
const clearPage = "!document.documentElement.hasAttribute('data-sweep') && !document.hidden"
const radio = (root, name) => 'Array.from(document.querySelectorAll(' + JSON.stringify(root + ' [role=radio]') +
  ')).find(e => e.textContent.trim() === ' + JSON.stringify(name) + ')'
const checked = expression => '(' + expression + ')?.getAttribute("aria-checked") === "true"'
const step = (name, data = {}) => {
  phase = name
  const item = { cycle, phase, ...data }
  write(item)
  activeRun?.actions.push({ ...stamp(), ...item })
}
const error = (type, detail, warning = false) => {
  const item = { ...stamp(), cycle, phase, type, detail }
  ;(warning ? report.warnings : report.errors).push(item)
  write(item)
}
const motion = (...steps) => perform(tab, { slug: phase, steps })
const tap = (sel, more = {}) => motion(['tap', { sel, ...more }])
const current = () => evaluate('({url:location.href,origin:performance.timeOrigin,hidden:document.hidden})')
async function navigate(slug, selector, cold = false) {
  const path = '/en/components/' + slug
  step('route-' + slug)
  if (cold) await tab.goto(base + path)
  else {
    await evaluate(`(() => {
      const button = document.querySelector('.docs-nav-toggle')
      if (button?.getClientRects().length && button.ariaExpanded === 'false') button.click()
    })()`)
    const link = select('#docs-nav-links a[href="' + path + '"]')
    await wait('!!' + link)
    // Real Vue Router link handlers. Never replace documents or push a fake URL.
    await evaluate(link + '.click()')
  }
  const stage = '.docs-primary .demo-stage[data-stage="' + slug + '"] '
  await wait('location.pathname === ' + JSON.stringify(path) + ' && !!' + select(stage + selector) + ' && ' + clearPage, 30000)
  const actual = await current()
  timeOrigin ??= actual.origin
  assert.equal(actual.origin, timeOrigin, 'SPA navigation replaced the document')
  await centre(tab)
  await wait('document.fonts.status==="loaded" && [...document.querySelectorAll(' + JSON.stringify(stage + 'canvas') + ')].some(c=>c.width && c.height)', 25000)
  if (slug === 'button') await wait('__soak.target()?.ready && __soak.target().paints > 0', 20000)
  await sleep(400)
  await centre(tab)
  await sleep(180)
}

async function surface(name) {
  step('surface-' + name)
  const r = radio('.docs-primary .example-surface', name)
  await wait('!!' + r)
  await evaluate(r + '.click()')
  await wait(checked(r))
  await sleep(430)
}
async function theme(name) {
  step('theme-' + name)
  const button = select('button.header-button[aria-label="Switch to ' + name + ' mode"]')
  await wait('!!' + button + ' && ' + clearPage)
  await evaluate(button + '.click()')
  await wait('document.documentElement.classList.contains("dark") === ' + (name === 'dark') + ' && ' + clearPage, 20000)
  await sleep(240)
}

async function returnButton() {
  step('button-press')
  await tap('button[aria-pressed]')
  await wait(host + '.getAttribute("aria-pressed") === "true"')
  await sleep(1100)
  step('button-away')
  const before = await evaluate('__soak.target(true)')
  assert.ok(before.visible && before.filled && before.snapshot?.width && before.snapshot.height, JSON.stringify(before))
  const leave = await evaluate('__soak.leave()')
  await sleep(2750)
  const scheduled = await evaluate('__soak.target()')
  if (scheduled.snapshot?.width) await wait('!__soak.target().snapshot?.width', 4500)
  const away = await evaluate('__soak.target()')
  step('button-resource', { before, leave, scheduled, away })
  assert.equal(away.id, before.id)
  assert.equal(away.visible, false)
  assert.equal(away.snapshot?.id, before.snapshot.id)
  assert.equal(away.snapshot.width * away.snapshot.height, 0)
  assert.ok(away.deletedTextures > before.deletedTextures, 'No texture deletion after the long exit')
  await centre(tab)
  await wait('__soak.target()?.paints > ' + away.paints + ' && __soak.target().visible', 10000)
  const back = await evaluate('__soak.target(true)')
  assert.ok(back.ready && back.filled && back.snapshot?.width && back.snapshot.height, JSON.stringify(back))
  assert.equal(back.id, before.id)
  await tap('button[aria-pressed]')
  await wait(host + '.getAttribute("aria-pressed") === "false"')
  step('button-recovered', { back, awayMs: round(away.at - leave.notified), after: false })
}

async function exercise() {
  await surface('Liquid')
  await surface('Hybrid')
  await returnButton()
  await theme('dark')
  await navigate('select', '[role=combobox]')
  await surface('Frosted')
  const popup = '[data-glass-popup]:not([data-glass-arriving]):not([data-ending-style])'
  const options = JSON.stringify(popup + ' [role=option]')
  const open = async () => {
    await tap('[role=combobox]')
    await wait(combo + '.getAttribute("aria-expanded")==="true" && [...document.querySelectorAll(' + options + ')].filter(x=>x.getClientRects().length).length===3 && ' +
      select(popup + ' canvas') + '?.width > 0', 15000)
    await sleep(350)
  }
  const closed = async () => {
    await wait(combo + '.getAttribute("aria-expanded")!=="true" && [...document.querySelectorAll("[data-glass-popup]")].every(el=>!el.getClientRects().length && !el.querySelector("canvas")?.width)', 12000)
  }
  step('select-open')
  await open()
  await tap(popup + ' [role=option]', { page: true, nth: 1 })
  await closed()
  await wait(combo + '.textContent.includes("Next-day delivery") || ' + select(primary + '[name=delivery]') + '?.value === "express"')
  step('select-chosen', { label: await evaluate(combo + '.textContent.trim()') })
  await open()
  await motion(['key', 'Escape'])
  await closed()
  step('select-escape', { focusReturned: await evaluate('document.activeElement === ' + combo) })
  await navigate('slider', '[role=slider]')
  const initial = await evaluate(sliderValue)
  assert.equal(initial, 40)
  await motion(['drag', { sel: '[data-slot=slider-track]' }, [0.42, 0.5], [0.85, 0.5], 24, 22])
  await wait(sliderValue + ' > 60')
  const dragged = await evaluate(sliderValue)
  await motion(['focus', { sel: '[role=slider]' }], ['key', 'End'])
  await wait(sliderValue + ' === 100')
  step('slider-drag-key', { initial, dragged, final: 100 })
  for (const role of ['switch', 'checkbox']) {
    const sel = '[role=' + role + ']'
    const value = select(primary + sel) + '.getAttribute("aria-checked")'
    await navigate(role, sel)
    assert.equal(await evaluate(value), 'true')
    for (const expected of ['false', 'true']) {
      await tap(sel)
      await wait(value + ' === "' + expected + '"')
      await sleep(380)
    }
    step(role + '-roundtrip')
  }
  await navigate('tabs', '[role=radio]')
  for (const name of ['Month', 'Day']) {
    await tap('[role=radio]', { text: name })
    await wait(checked(radio('.docs-primary .demo-stage', name)))
    await sleep(590)
    step('tabs-' + name)
  }
  await theme('light')
  await navigate('button', 'button[aria-pressed]')
}

async function memory() {
  return {
    ...stamp(),
    heap: await tab.send('Runtime.getHeapUsage'),
    dom: await tab.send('Memory.getDOMCounters'),
    metrics: Object.fromEntries((await tab.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value])),
  }
}
async function checkpoint() {
  step('button-idle')
  await wait(clearPage + ' && ' + checked(radio('.docs-primary .example-surface', 'Hybrid')) +
    ' && ' + host + '.getAttribute("aria-pressed")==="false" && __soak.target()?.ready')
  await centre(tab)
  await sleep(idleMs)
  await tab.send('Runtime.discardConsoleEntries')
  const before = await memory()
  if (gc) await tab.send('HeapProfiler.collectGarbage')
  const page = await evaluate('__soak.snapshot()')
  // Reclaim the probe's temporary arrays and records pruned by snapshot().
  if (gc) await tab.send('HeapProfiler.collectGarbage')
  const after = await memory()
  const row = { cycle, ...stamp(), page, before, after }
  save('checkpoint-' + String(cycle).padStart(3, '0') + '.json', row)
  assert.equal(page.timeOrigin, timeOrigin)
  assert.equal(page.path, '/en/components/button')
  assert.equal(page.theme, 'light')
  assert.equal(page.lang, 'en')
  assert.equal(page.hidden, false)
  assert.deepEqual(page.viewport, [393, 780, 2])
  assert.ok(page.button.visible && page.button.ready && page.button.paints && page.canvas.visible > 0)
  assert.equal(page.visiblePopups, 0)
  assert.ok(page.gl.contexts.length > 0 && page.gl.resources.Texture.created > 0)
  if (page.gl.errors.length) error('WebGL', page.gl.errors)
  if (page.gl.lost || page.gl.contexts.some(c => c.lost)) error('WebGL lost', page.gl.contexts)
  for (const [type, resource] of Object.entries(page.gl.resources)) {
    if (resource.failed) error('GL allocation', { type, failed: resource.failed })
  }
  return {
    attachedElements: page.mountedElements, mountedHosts: page.mountedHosts,
    canvases: page.canvas.mounted, visibleCanvases: page.canvas.visible,
    canvasPixels: page.canvas.pixels, visiblePixels: page.canvas.visiblePixels,
    createdContexts: page.gl.requested, liveContexts: page.gl.contexts.length,
    drawingBufferPixels: page.gl.contexts.reduce((s, c) => s + c.width * c.height, 0),
    createdTextures: page.gl.resources.Texture.created,
    deletedTextures: page.gl.resources.Texture.deleted,
    collectedTextures: page.gl.resources.Texture.collected,
    textureBalance: page.gl.resources.Texture.balance,
    texturePixels: page.gl.texturePixels,
    ...Object.fromEntries(Object.entries(page.gl.resources).map(([k, v]) => ['live' + k, v.liveHandles])),
    documents: after.dom.documents, nodes: after.dom.nodes, listeners: after.dom.jsEventListeners,
    heapBytes: after.heap.usedSize, preGCHeapBytes: before.heap.usedSize,
    backingBytes: after.heap.backingStorageSize, embedderBytes: after.heap.embedderHeapUsedSize,
  }
}
function trends() {
  const rows = report.cycles.map(c => c.idle)
  const n = rows.length
  if (n < 2) return {}
  const window = Math.min(3, Math.floor(n / 2))
  const stats = {}
  for (const key of Object.keys(rows[0])) {
    const values = rows.map(r => r[key])
    if (!values.every(Number.isFinite)) continue
    const startMedian = median(values.slice(0, window))
    const endMedian = median(values.slice(-window))
    const changed = values.slice(1).map((x, i) => x - values[i])
    stats[key] = {
      first: values[0], last: values.at(-1), delta: values.at(-1) - values[0],
      min: Math.min(...values), max: Math.max(...values),
      window, startMedian, endMedian, medianDelta: endMedian - startMedian,
      increases: changed.filter(x => x > 0).length, decreases: changed.filter(x => x < 0).length,
    }
  }
  return stats
}
function writeReport() {
  report.updated = now()
  report.measuredSeconds = runStart ? round((performance.now() - runStart) / 1000, 3) : 0
  report.totalSeconds = round((performance.now() - sessionStart) / 1000, 3)
  report.trends = trends()
  save('summary.json', report)
}
function listen() {
  const own = url => !url || url.startsWith(base + '/')
  const requests = new Map()
  tab.on('Log.entryAdded', ({ entry }) => {
    if (/warning|error/.test(entry.level) && own(entry.url)) error('browser', entry.text.slice(0, 800), entry.level === 'warning')
  })
  tab.on('Runtime.consoleAPICalled', e => {
    if (/warning|error/.test(e.type)) error('console', e.args.map(a => String(a.value ?? a.description ?? '').slice(0, 500)), e.type === 'warning')
  })
  tab.on('Runtime.exceptionThrown', e => error('exception', (e.exceptionDetails.exception?.description ?? e.exceptionDetails.text).slice(0, 1200)))
  tab.on('Network.requestWillBeSent', e => {
    if (own(e.request.url)) requests.set(e.requestId, new URL(e.request.url).pathname)
  })
  tab.on('Network.loadingFinished', e => requests.delete(e.requestId))
  tab.on('Network.loadingFailed', e => {
    const path = requests.get(e.requestId)
    requests.delete(e.requestId)
    if (path) error('network', { path, reason: e.errorText }, !!e.canceled)
  })
  tab.on('Network.responseReceived', ({ response }) => {
    if (own(response.url) && response.status >= 400) error('http', [response.status, new URL(response.url).pathname])
  })
  tab.on('Page.navigatedWithinDocument', e => write({ cycle, phase, navigation: new URL(e.url).pathname }))
  tab.on('Inspector.targetCrashed', () => error('crash', 'Renderer terminated'))
}

try {
  browser = await launch()
  report.browser = await browser.send('Browser.getVersion')
  tab = await openTab(browser, { phone: { ...PHONE, dpr: 2, cpu }, inject: ['(' + probe + ')()'] })
  listen()
  await tab.send('Log.enable')
  await tab.send('Performance.enable')
  await tab.send('Network.setBlockedURLs', { urls: ['*v.akalan.dev*', '*api.github.com*', '*api.open-meteo.com*'] })
  await tab.throttle(cpu)
  await navigate('button', 'button[aria-pressed]', true)
  report.cold = await checkpoint()
  runStart = performance.now()
  report.measurementStarted = now()
  writeReport()
  do {
    cycle++
    activeRun = { cycle, start: stamp(), actions: [] }
    const start = performance.now()
    await exercise()
    activeRun.idle = await checkpoint()
    activeRun.end = stamp()
    activeRun.durationMs = round(performance.now() - start)
    const { actions, ...summary } = activeRun
    save('cycle-' + String(cycle).padStart(3, '0') + '.json', activeRun)
    report.cycles.push(summary)
    writeReport()
    const idle = activeRun.idle
    console.log(cycle, report.measuredSeconds + 's', 'heap', idle.heapBytes, 'DOM', idle.nodes,
      'listeners', idle.listeners, 'textures', idle.liveTexture, 'canvases', idle.canvases, 'errors', report.errors.length)
    activeRun = null
  } while (cycle < minCycles || performance.now() - runStart < minSeconds * 1000)
  report.status = report.errors.length ? 'completed-with-errors' : 'completed'
  if (report.errors.length) process.exitCode = 1
} catch (e) {
  error('failed-step', String(e.stack ?? e))
  report.status = 'incomplete'
  if (activeRun) save('incomplete-cycle.json', activeRun)
  writeReport()
  if (tab) {
    const debug = await evaluate(`({
      url:location.href, target:window.__soak?.target(), primary:document.querySelector('.docs-primary')?.innerText?.slice(0,500),
      body:document.body.className, sweep:document.documentElement.dataset.sweep,
      controls:Array.from(document.querySelectorAll('.docs-primary [role],[data-glass-popup]'), node => [
        node.getAttribute('role'),node.getAttribute('aria-expanded'),node.getAttribute('aria-checked'),
        node.getBoundingClientRect().toJSON(),node.textContent.trim().slice(0,60)
      ])
    })`).catch(() => null)
    save('failure.json', debug)
    const png = await tab.send('Page.captureScreenshot', { format: 'png' }).catch(() => null)
    if (png) writeFileSync(join(out, 'failure.png'), Buffer.from(png.data, 'base64'))
  }
  console.error(e)
  process.exitCode = 1
} finally {
  writeReport()
  await browser?.close()
}
