// Reuse measure.mjs for the exact production interaction. The extra windows
// and diagnostic hooks intentionally make these samples a separate experiment.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'
const kit = id => import(pathToFileURL(resolve('perf/kit/' + id + '.mjs')))
const { runOnce, measuresOf, nameOf } = await kit('measure')
const { pagesOf, HERO } = await kit('pages')
const { endStateExpression } = await kit('outcomes')
const { compare } = await kit('stats')
const [out, ...names] = process.argv.slice(2)
assert.ok(out, 'node perf/results/stages-10-15-20261227/tools/steady-site.mjs <new output directory> carousel [button ...]')
const cases = pagesOf(names.join(',') || 'carousel')
assert.ok(new Set(cases.map(p => p.slug)).size === cases.length, 'Duplicate scenario')
const urls = { a: 'http://127.0.0.1:5221', b: 'http://127.0.0.1:5222' }
const rounds = 4, earlyMs = 3000, settleMs = 2500, idleMs = 3000, readyTimeout = 15000
const save = (file, data) => writeFileSync(join(out, file), JSON.stringify(data, null, 2) + '\n', { flag: 'wx' })
for (const side of ['a', 'b']) {
  for (const page of cases) for (let i = 0; i < rounds; i++) {
    assert.ok(!existsSync(join(out, side, nameOf(page, 2, i) + '.json')), 'Use a fresh output folder')
  }
  mkdirSync(join(out, side), { recursive: true })
}
assert.ok(!existsSync(join(out, 'summary.json')), 'Use a fresh output folder')

function install(slug, hero) {
  const K = window.__kit, now = performance.now.bind(performance)
  const stamp = () => [K.win.name, +now().toFixed(2)]
  const carousel = slug === 'carousel'
  const slots = {
    previous: '.glass-carousel-arrow.is-previous', next: '.glass-carousel-arrow.is-next',
    play: '.glass-carousel-play', pill: '.glass-carousel-pill',
  }
  const groups = new WeakMap(), canvases = new Map(), contexts = new WeakSet()
  const snapshots = {}, visibility = [], touches = [], programs = [], programRef = new WeakMap()
  let id = 0
  function identify(c) {
    let rec = groups.get(c)
    if (!rec) {
      rec = { id: ++id, total: 0, windows: {} }
      groups.set(c, rec)
      canvases.set(rec.id, rec)
    }
    return rec
  }
  // Mirror the built-in kit's getContext / drawImageGL classification.
  // No selectors, style reads, bounds, getImageData or GL queries during motion.
  const get = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
    const ctx = get.call(this, kind, ...args)
    if (ctx && /webgl/.test(kind)) contexts.add(this)
    return ctx
  }
  const draw = CanvasRenderingContext2D.prototype.drawImage
  CanvasRenderingContext2D.prototype.drawImage = function (src, ...args) {
    const result = draw.call(this, src, ...args)
    if (contexts.has(src)) {
      const rec = identify(this.canvas), w = K.win
      const t = now()
      const counts = rec.windows[w.name] ??= { count: 0, first: t, last: t, bins: [] }
      const i = Math.floor((t - w.t0) / 500)
      counts.count++
      counts.last = t
      counts.bins[i] = (counts.bins[i] || 0) + 1
      rec.total++
    }
    return result
  }
  // Observe the application's own queries only. Never block compilation by
  // asking the driver for completion or link status from this diagnostic.
  const gl2 = WebGL2RenderingContext.prototype
  const link = gl2.linkProgram, param = gl2.getProgramParameter, use = gl2.useProgram
  gl2.linkProgram = function (program) {
    const p = { id: programs.length + 1, link: stamp(), byPhase: {} }
    programs.push(p)
    programRef.set(program, p)
    return link.call(this, program)
  }
  gl2.getProgramParameter = function (program, key) {
    const result = param.call(this, program, key)
    const p = programRef.get(program)
    if (p) {
      const q = p.byPhase[K.win.name] ??= { pending: 0, completed: 0, status: 0, other: 0 }
      if (key === 0x91b1) {
        if (result) { q.completed++; p.complete ??= stamp() }
        else { q.pending++; p.lastPending = stamp() }
      } else if (key === this.LINK_STATUS) {
        q.status++
        p.linked ??= [...stamp(), result]
      } else q.other++
    }
    return result
  }
  gl2.useProgram = function (program) {
    const p = programRef.get(program)
    if (p) p.firstUse ??= stamp()
    return use.call(this, program)
  }
  const ioLog = new WeakMap()
  const NativeIO = IntersectionObserver
  let observer = 0
  window.IntersectionObserver = class extends NativeIO {
    constructor(callback, init) {
      const n = ++observer
      super((entries, io) => {
        for (const entry of entries) {
          if (!ioLog.has(entry.target)) ioLog.set(entry.target, [])
          ioLog.get(entry.target).push([n, K.win.name, entry.time, entry.isIntersecting, entry.intersectionRatio, entries.length])
        }
        callback.call(io, entries, io)
      }, init)
    }
  }
  document.addEventListener('visibilitychange', () => visibility.push([...stamp(), document.visibilityState]))
  for (const kind of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) {
    addEventListener(kind, e => {
      if (K.win.name !== 'motion' || !e.isTrusted) return
      const p = e.changedTouches[0]
      touches.push([kind, e.timeStamp, p?.clientX, p?.clientY])
    }, { passive: true, capture: true })
  }
  const root = () => carousel ? hero()?.querySelector('.glass-carousel') : hero()
  const targets = el => carousel
    ? Object.fromEntries(Object.entries(slots).map(([name, selector]) => [name, el?.querySelector(selector + ' canvas')]))
    : Object.fromEntries(Array.from(el?.querySelectorAll('canvas') ?? [], (c, i) => ['canvas-' + i, c]))
  const painted = c => !!c && !!groups.get(c)?.total && c.width > 1 && c.height > 1 &&
    (!carousel || c.closest('[data-glass-host]')?.hasAttribute('data-glass-ready'))
  const ready = () => {
    const cs = Object.values(targets(root()))
    return carousel ? cs.length === 4 && cs.every(painted) : cs.some(painted)
  }
  const describe = e => e && [e.localName, e.getAttribute('class')?.slice(0, 128), e.getAttribute('aria-label')].filter(Boolean).join(' ')
  const rect = e => {
    const r = e.getBoundingClientRect()
    return [r.left, r.top, r.width, r.height].map(x => +x.toFixed(2))
  }
  function snapshot(label) {
    const el = root(), selected = el?.querySelectorAll('[role=tab][aria-selected=true]') ?? []
    const target = targets(el)
    const ids = Object.fromEntries(Object.entries(target).map(([k, c]) => [k, c ? identify(c).id : null]))
    const list = Array.from(document.querySelectorAll('canvas'), c => {
      const host = c.closest('[data-glass-host]') ?? c.parentElement
      const [x, y, w, h] = rect(c), rec = identify(c)
      const intersects = x < innerWidth && x + w > 0 && y < innerHeight && y + h > 0 && w > 0 && h > 0
      const visible = c.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      return {
        id: rec.id, host: describe(host), group: describe(host.parentElement), hostRect: rect(host),
        inPrimary: !!el?.contains(c), rect: [x, y, w, h], pixels: [c.width, c.height],
        visible, intersects, drawn: rec.total, ready: host.hasAttribute('data-glass-ready'),
        hostIO: ioLog.get(host)?.slice(), canvasIO: ioLog.get(c)?.slice(),
      }
    })
    const rows = list.filter(x => Object.values(ids).includes(x.id))
    const effective = x => x.visible && x.intersects && x.drawn > 0 && (!carousel || x.ready)
    snapshots[label] = {
      at: now(), path: location.pathname, scroll: scrollY, ids, list, ready: ready(),
      allVisible: carousel ? rows.length === 4 && rows.every(effective) : rows.some(effective),
      selected: Array.from(selected, v => Number(v.dataset.carouselPage)),
      count: el?.querySelectorAll('[role=tab]').length,
      slides: Array.from(el?.querySelectorAll('.glass-carousel-item[data-active] .color-slide') ?? [], v => v.textContent.trim()),
      arrived: el?.hasAttribute('data-arrived'),
      play: el?.querySelector('.glass-carousel-play')?.getAttribute('aria-label'),
      viewportX: el?.querySelector('.glass-carousel-viewport')?.scrollLeft,
      pending: programs.filter(p => p.lastPending && !p.complete && !p.linked).map(p => p.id),
    }
  }
  // End the second idle period before reading layout. The real motion window
  // still starts 300 ms before perform(), exactly as in measure.mjs.
  const open = K.open
  K.open = (name, ...args) => {
    if (name === 'motion') {
      open('inventory')
      snapshot('idle')
    }
    return open(name, ...args)
  }
  window.__carouselDiag = {
    ready, snapshot,
    report() {
      snapshot('after')
      return { snapshots, canvases: Array.from(canvases.values()), programs, touches, visibility }
    },
  }
}

async function sample(page, side, round) {
  let timedOut = false
  const probe = '(' + install + ')(' + JSON.stringify(page.slug) + ', () => ' + HERO + ')'
  const test = {
    ...page,
    async prepare(tab) {
      await page.prepare?.(tab)
      // This is the original run's idle. Do not inspect DOM until it ends.
      await tab.evaluate('__kit.open("early")')
      await sleep(earlyMs)
      await tab.evaluate('__kit.open("waiting"); __carouselDiag.snapshot("early")')
      try { await tab.waitFor('__carouselDiag.ready()', readyTimeout) }
      catch { timedOut = true }
      await sleep(settleMs)
      await tab.evaluate('__carouselDiag.snapshot("beforeIdle")')
    },
  }
  const run = await runOnce({
    page: test, url: urls[side], dpr: 2, cpu: 6, idleMs, inject: [probe],
    extra: '({ outcome: ' + (endStateExpression(page) ?? 'null') + ', diagnostic: __carouselDiag.report() })',
  })
  const verification = run.verification ?? run.extra.outcome
  const { dump, log, errors } = run
  const { snapshots, canvases, touches, visibility } = run.extra.diagnostic
  const { early, beforeIdle, idle, after } = snapshots
  const issues = []
  const check = (ok, label) => { if (!ok) issues.push(label) }
  check(verification?.ok, 'standard outcome')
  check(!timedOut, 'target readiness timeout')
  check(beforeIdle.ready && beforeIdle.allVisible && idle.ready && idle.allVisible, 'target not painted and visible throughout idle boundaries')
  check(!dump.hidden && visibility.every(v => v[2] === 'visible'), 'hidden page')
  check(!log.length && !errors.length, 'console or GL error')
  check(dump.contexts.some(c => c.state === 'live') && dump.contexts.every(c => ['live', 'collected'].includes(c.state)), 'no GL or lost context')
  check(run.cpu === 6 && dump.dpr === 2 && dump.viewport.inner.join() === '393,780' &&
    dump.viewport.screen.join() === '393,780', 'wrong profile')
  const motion = dump.wins.find(w => w.name === 'motion')
  check(motion.frames.length > 0 && motion.frames.every(f => Number.isFinite(f.gap) && f.gap >= 0), 'invalid frames')
  const down = motion.inputs.find(i => i.type === 'pointerdown' || i.type === 'keydown')
  const carousel = page.slug === 'carousel'
  if (carousel) {
    check(verification?.slug === page.slug && [early, beforeIdle, idle, after].every(s => s.path === page.path), 'carousel route')
    check([early, beforeIdle, idle].every(s => s.count === 4 && String(s.selected) === '2' && s.slides.includes('Aurora violet')), 'unexpected initial slide')
    check(after.ready && after.allVisible && String(after.selected) === '3' && String(after.slides) === 'Sunset orange', 'slide did not advance')
    check(touches[0]?.[0] === 'touchstart' && touches.at(-1)?.[0] === 'touchend' &&
      touches.some(t => t[0] === 'touchmove') && touches[0][2] - touches.at(-1)[2] > 60, 'missing swipe')
    check(Number.isFinite(down?.toDraw) && Number.isFinite(down?.toFrame), 'missing input latency')
  }
  const windows = {}
  for (const w of dump.wins.filter(w => ['load', 'early', 'waiting', 'idle', 'motion'].includes(w.name))) {
    const duration = w.t1 - w.t0
    const counts = canvases.filter(c => c.windows[w.name]?.count).map(c => [c.id, c.windows[w.name].count])
    const byId = Object.fromEntries(counts)
    const reference = w.name === 'early' || w.name === 'load' ? early : w.name === 'waiting' ? beforeIdle : idle
    const bySlot = Object.fromEntries(Object.entries(reference.ids).map(([key, id]) => [key, byId[id] || 0]))
    const copies = w.n['g2d.drawImageGL'] ?? 0
    const primaryCopies = Object.values(bySlot).reduce((x, y) => x + y, 0)
    const scriptMs = ['script.raf', 'script.timer', 'script.observer'].reduce((s, k) => s + (w.ms[k] ?? 0), 0)
    const draws = w.n['gl.drawArrays'] ?? 0
    const active = w.frames?.filter(f => f.n['g2d.drawImageGL']) ?? []
    windows[w.name] = {
      start: w.t0, duration, byId, bySlot, draws, copies, primaryCopies, otherCopies: copies - primaryCopies,
      drawsPerSec: draws * 1000 / duration, copiesPerSec: copies * 1000 / duration,
      scriptMs, scriptMsPerSec: scriptMs * 1000 / duration, dd: w.n.dd || 0,
      pollsAndStatus: w.n['sync.getProgramParameter'] || 0, frameCount: w.frames?.length,
      activeFrames: w.frames ? active.length : undefined,
      copiesPerActiveFrame: active.length ? copies / active.length : undefined,
    }
    check(counts.reduce((sum, pair) => sum + pair[1], 0) === copies, 'copy accounting ' + w.name)
  }
  if (carousel) {
    check(windows.motion.primaryCopies > 0, 'no target copies during swipe')
    check(Object.keys(idle.ids).every(name => beforeIdle.ids[name] === idle.ids[name] && idle.ids[name] === after.ids[name]), 'target canvas changed')
  }
  const measures = measuresOf(run)
  const metrics = {
    firstGlass: measures['load.firstGlass'], inputToDraw: down?.toDraw, inputToFrame: down?.toFrame,
    p95: measures['motion.gapP95'], p99: measures['motion.gapP99'], maxGap: measures['motion.gapMax'],
    scriptSum: measures['motion.scriptSum'], copyMs: measures['motion.copyMs'],
  }
  for (const name of ['early', 'idle', 'motion']) {
    for (const field of ['draws', 'copies', 'dd', 'drawsPerSec', 'copiesPerSec', 'scriptMsPerSec', 'primaryCopies', 'otherCopies', 'pollsAndStatus']) {
      metrics[name + '.' + field] = windows[name][field]
    }
    for (const [slot, n] of Object.entries(windows[name].bySlot)) metrics[name + '.slot.' + slot] = n
  }
  const observations = {
    earlyPainted: early.allVisible, latePainted: idle.allVisible, earlyPending: early.pending,
    latePending: idle.pending, selected: [idle.selected, after.selected], activeFrames: windows.motion.activeFrames,
    motionMs: windows.motion.duration, copiesPerActiveFrame: windows.motion.copiesPerActiveFrame,
    touches: touches.length, windows,
  }
  return { ...run, round, side, verification, timedOut, issues, observations, measures, metrics, ok: !issues.length }
}

const summary = { urls, rounds, earlyMs, settleMs, idleMs, readyTimeout, pages: {}, passed: true }
for (const page of cases) {
  const rows = []
  for (let round = 0; round < rounds; round++) for (const side of round % 2 ? 'ba' : 'ab') {
    const file = join(side, nameOf(page, 2, round) + '.json')
    let row
    try { row = await sample(page, side, round) }
    catch (e) { row = { ok: false, page: page.slug, round, side, issues: [e.message] } }
    save(file, row)
    const { ok, issues, observations, metrics } = row
    rows.push({ file, round, side, ok, issues, observations, metrics })
    console.log(page.slug, round, side, ok ? 'valid' : issues, 'ready', observations?.earlyPainted, observations?.latePainted,
      'per-slot motion copies', observations?.windows.motion.bySlot, 'total', metrics?.['motion.copies'], 'p95', metrics?.p95)
  }
  const valid = rows.every(row => row.ok)
  const sideMetrics = side => rows.filter(r => r.side === side).map(r => r.metrics)
  const comparison = valid ? compare(sideMetrics('a'), sideMetrics('b')) : null
  const report = summary.pages[page.slug] = { valid, rows, comparison }
  save(page.slug + '.json', report)
  summary.passed &&= valid
}
save('summary.json', summary)
if (!summary.passed) process.exitCode = 1
