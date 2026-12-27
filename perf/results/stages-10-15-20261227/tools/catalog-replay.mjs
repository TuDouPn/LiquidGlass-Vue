// node catalog-replay.mjs <fresh report directory> under pair.mjs serve.
// Keep the original direct /components visit, centering, waits and margin swipe.
// Observe a second identical swipe in the same tab, after warming both positions.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'
import { PHONE, launch, openTab, needWebSocket, sleep } from '../../../lib/cdp.mjs'
import { PROBE, LATE, measuresOf } from '../../../kit/measure.mjs'
import { pagesOf, centre, perform } from '../../../kit/pages.mjs'
import { compare, round, THRESHOLD } from '../../../kit/stats.mjs'

const [out] = process.argv.slice(2)
if (!out || process.argv.length !== 3) throw new Error('Expected one output directory')
needWebSocket()
const [page] = pagesOf('components')
const phone = { ...PHONE, dpr: 2, cpu: 6 }
const rounds = ['ab', 'ba', 'ab', 'ba']
const motionNames = ['first', 'second']
const file = (side, i) => join(side, 'components@2x-0' + i + '.json')
const write = (name, data) => writeFileSync(join(out, name), JSON.stringify(data, null, name === 'summary.json' ? 2 : 0) + '\n', { flag: 'wx' })
for (const side of ['a', 'b']) {
  mkdirSync(join(out, side), { recursive: true })
  if (existsSync(join(out, 'summary.json')) || rounds.some((_, i) => existsSync(join(out, file(side, i))))) {
    throw new Error('Use a fresh report directory')
  }
}

// Additional passive timestamps and weak references. Program status queries and
// stage bounds are collected only between timed intervals.
function install() {
  const sources = new WeakSet(), painted = new WeakMap(), links = []
  const ids = new WeakMap(), bound = new WeakMap(), program = new WeakMap()
  let lastLink = 0, lastScroll = 0, hidden = 0, copies = 0, active = null
  const now = () => performance.now()
  for (const type of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!type) continue
    const link = type.prototype.linkProgram
    type.prototype.linkProgram = function (program) {
      const result = link.call(this, program)
      lastLink = now()
      sources.add(this.canvas)
      if (program) {
        links.push({ gl: new WeakRef(this), program: new WeakRef(program), time: lastLink })
        ids.set(program, links.length)
      }
      return result
    }
    // Observe the existing API calls. The frame counter labels draws to the
    // default framebuffer as glass work and excludes preparatory offscreen draws.
    const gl = type.prototype, bind = gl.bindFramebuffer, use = gl.useProgram
    gl.bindFramebuffer = function (target, fb) {
      if (target !== 0x8ca8) bound.set(this, !!fb)
      return bind.call(this, target, fb)
    }
    gl.useProgram = function (p) {
      program.set(this, p ? ids.get(p) : null)
      return use.call(this, p)
    }
    for (const name of ['drawArrays', 'drawElements']) {
      const draw = gl[name]
      gl[name] = function (...args) {
        if (active?.down) active.draws.push({ t: now(), offscreen: !!bound.get(this), program: program.get(this) })
        return draw.apply(this, args)
      }
    }
  }
  const draw = CanvasRenderingContext2D.prototype.drawImage
  CanvasRenderingContext2D.prototype.drawImage = function (src, ...args) {
    const result = draw.call(this, src, ...args)
    if (sources.has(src)) {
      const t = now()
      const canvas = this.canvas
      painted.set(canvas, { t, w: canvas.width, h: canvas.height })
      copies++
      if (active?.down) {
        const stage = canvas.closest?.('[data-stage]')?.dataset.stage ?? (canvas.isConnected ? 'page' : 'detached')
        active.copies.push({ t, stage })
      }
    }
    return result
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) hidden++ })
  addEventListener('pointerdown', e => {
    if (!active || !e.isTrusted || active.down) return
    active.down = { ts: e.timeStamp, seen: now(), y: scrollY, type: e.pointerType, x: e.clientX, touchY: e.clientY }
  }, { capture: true, passive: true })
  for (const name of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) {
    addEventListener(name, e => {
      if (!active || !e.isTrusted) return
      const pt = e.changedTouches[0]
      active.touches.push({ name, ts: e.timeStamp, x: pt?.clientX, y: pt?.clientY })
    }, { passive: true, capture: true })
  }
  addEventListener('scroll', e => {
    lastScroll = now()
    if (active?.down && scrollY !== active.down.y) {
      active.scrolls.push({ t: lastScroll, ts: e.timeStamp, y: scrollY })
    }
  }, { passive: true })

  function programs() {
    const result = { live: 0, complete: 0, pending: 0, failed: 0, withoutKHR: 0, retired: 0 }
    for (const entry of links) {
      const gl = entry.gl.deref(), p = entry.program.deref()
      if (!gl || !p || gl.isContextLost() || !gl.isProgram(p)) { result.retired++; continue }
      result.live++
      const ext = gl.getExtension('KHR_parallel_shader_compile')
      if (!ext) result.withoutKHR++
      if (ext && !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) result.pending++
      else if (gl.getProgramParameter(p, gl.LINK_STATUS)) result.complete++
      else result.failed++
    }
    return result
  }
  function inspect(checkLinks = false) {
    const root = document.documentElement
    const visible = el => {
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth
    }
    const tiles = [...document.querySelectorAll('.component-catalog [data-stage]')].filter(visible)
    const outputs = []
    for (const tile of tiles) for (const c of tile.querySelectorAll('canvas')) {
      const last = painted.get(c)
      if (last && last.w && last.h && last.w === c.width && last.h === c.height && visible(c)) {
        outputs.push({ stage: tile.dataset.stage, ...last })
      }
    }
    return {
      page: location.pathname, catalog: !!document.querySelector('.component-catalog #catalog-title'),
      hidden: document.hidden, hiddenEvents: hidden, dpr: devicePixelRatio, touches: navigator.maxTouchPoints,
      screen: [screen.width, screen.height], inner: [innerWidth, innerHeight],
      client: [root.clientWidth, root.clientHeight], width: root.scrollWidth, scale: visualViewport?.scale,
      fonts: document.fonts.status, y: scrollY, stages: tiles.map(tile => tile.dataset.stage), outputs,
      copies, lastScroll, lastLink, links: links.length, programs: checkLinks ? programs() : null, t: now(),
    }
  }
  window.__replay = {
    inspect,
    start(name) {
      active = { startLinks: links.length, startLinkTime: lastLink, scrolls: [], copies: [], draws: [], touches: [] }
      __kit.open(name, true)
    },
    stop() {
      __kit.close()
      const item = active
      active = null
      return { ...item, end: inspect(), errors: __kit.glErrors(), contexts: __kit.live() }
    },
    restore(y) {
      const mark = { t: now(), y: scrollY, copies }
      window.scrollTo({ top: y, behavior: 'instant' })
      return mark
    },
  }
}

// Prove that the destination actually rendered before returning. The return
// also needs a fresh, in-viewport WebGL -> 2D copy, not just a nonzero canvas.
async function ready(tab, target, since) {
  const start = Date.now()
  let stable = null, last, polls = 0
  while (Date.now() - start < 60000) {
    last = await tab.evaluate('__replay.inspect(true)')
    polls++
    const p = last.programs
    const ok = Math.abs(last.y - target) <= 1 && last.lastScroll >= since && last.t - last.lastScroll >= 500 &&
      last.t - last.lastLink >= 500 && last.fonts === 'loaded' && !last.hidden &&
      p.live > 0 && p.complete === p.live && last.outputs.some(o => o.t >= since)
    if (!ok) stable = null
    else if (!stable || stable.links !== last.links || stable.y !== last.y || !equal(stable.stages, last.stages)) stable = last
    else if (last.t - stable.t >= 300) return { ok: true, target, since, polls, waitedMs: Date.now() - start, last }
    if (p.failed || last.hidden) break
    await sleep(150)
  }
  return { ok: false, target, since, polls, waitedMs: Date.now() - start, last }
}

// Assign completed rAF records by their timestamp. Split long-task duration
// at the boundary instead of attributing all the time to the start window.
// Copies and GL draws use their individual submission timestamps.
function summarizeMotion(label, part, row) {
  const win = row.dump.wins.find(w => w.name === label)
  const inputs = win.inputs.filter(i => i.type === 'pointerdown')
  const e = inputs[0]
  const issues = []
  const check = (ok, issue) => { if (!ok) issues.push(label + ': ' + issue) }
  const { end, down, draws, copies, scrolls, touches } = part
  check(inputs.length === 1 && !!down && e?.ts === down?.ts, 'missing or duplicate pointerdown')
  check(down?.type === 'touch' && Math.abs(down.x - 10) < 1 && Math.abs(down.touchY - 670) < 1, 'unexpected margin swipe')
  check(touches[0]?.name === 'touchstart' && touches.at(-1)?.name === 'touchend' &&
    !touches.some(t => t.name === 'touchcancel') && touches.some(t => t.name === 'touchmove'), 'trusted gesture')
  check(Math.abs(down?.y - row.centeredY) <= 1 && row.centeredY > 0, 'not centered')
  check(end.page === page.path && end.catalog && end.stages.length > 0, 'wrong destination')
  check(!end.hidden && !end.hiddenEvents && end.fonts === 'loaded', 'hidden or fonts')
  check(end.dpr === phone.dpr && end.touches > 0 && equal(end.screen,[phone.width,phone.height]) &&
    equal(end.inner,[phone.width,phone.height]) && end.width <= phone.width && end.scale === 1, 'device or horizontal overflow')
  check(!part.errors.length && part.contexts.some(c => c.state === 'live') &&
    part.contexts.every(c => ['live','collected'].includes(c.state)), 'GL error or lost context')
  check(win.frames.length > 1 && win.frames.every(f => Number.isFinite(f.gap) && f.gap >= 0), 'invalid timing window')
  if (!down || !e) return { issues, metrics: {} }
  const distance = end.y - down.y
  check(scrolls.length > 0 && scrolls[0].t >= down.ts && distance > 200 && distance <= 620, 'scroll distance')
  // Keep unchanged metric definitions by posing just this motion as the
  // standard window. The first and replay phases have distinct input arrays.
  const dump = { ...row.dump, wins: [{ ...win, name: 'motion' }] }
  const all = measuresOf({ page: page.slug, dump, errors: part.errors, log: row.log })
  const firstSurface = draws.find(d => !d.offscreen)
  const firstPaintFrame = win.frames.find(f => f.ts + f.gap >= down.ts &&
    (f.n['g2d.drawImageGL'] || f.px['gl.shaded']))
  const since = d => d ? round(d.t - down.ts, 3) : null
  const metrics = {
    seen: all['input.seen'], firstScroll: since(scrolls[0]),
    toDraw: all['input.toDraw'], toFrame: all['input.toFrame'],
    firstSurface: since(firstSurface), firstCopy: since(copies[0]),
    firstPaintFrameGap: firstPaintFrame ? round(firstPaintFrame.gap,3) : null,
    gapP95: all['motion.gapP95'], gapP99: all['motion.gapP99'], gapMax: all['motion.gapMax'],
    late: all['motion.late'], scriptP95: all['motion.scriptP95'], scriptMax: all['motion.scriptMax'],
    scriptSum: all['motion.scriptSum'], copies: all['motion.copies'], copyMs: all['motion.copyMs'],
    draws: all['motion.draws'], syncMs: all['motion.syncMs'], uploads: all['motion.uploads'],
  }
  // A warm view may no longer need a glass redraw. Keep that as a missing
  // presentation sample, never as a zero or an invented latency.
  if (draws.some(d => !d.offscreen) || copies.length) check(Number.isFinite(metrics.toDraw), 'untracked glass draw')
  check(Number.isFinite(metrics.firstScroll), 'no scroll timing')
  const entries = {}
  for (const [key,start,stop] of [['early',down.ts,down.ts+500], ['later',down.ts+500,win.t1]]) {
    const inWindow = t => t >= start && t < stop
    const frames = win.frames.filter(f => inWindow(f.ts))
    const frameSum = (pick) => round(frames.reduce((n,f) => n + (pick(f) ?? 0), 0),3)
    const counts = name => frameSum(f=>f.n[name])
    const gl = draws.filter(d => inWindow(d.t))
    const output = copies.filter(c => inWindow(c.t))
    const tasks = row.dump.vitals.longtasks.filter(([t,d]) => t < stop && t + d > start)
    const trace = {
      ms: round(stop - start,3), frames: frames.length, late: frames.filter(f=>f.gap>LATE).length,
      maxGap: round(Math.max(0,...frames.map(f=>f.gap)),3),
      scriptMs: frameSum(f=>f.script), pictures: counts('dd'), layouts: counts('layout.rect'),
      uploads: counts('gl.texImage2D') + counts('gl.texSubImage2D'), links: counts('gl.linkProgram'),
      status: counts('sync.getProgramParameter'), uniforms: counts('sync.getUniformLocation'),
      syncMs: frameSum(f=>Object.entries(f.ms).reduce((s,[k,v])=>s+(k.startsWith('sync.')?v:0),0)),
      copies: output.length, draws: gl.length, offscreen: gl.filter(d=>d.offscreen).length,
      surface: gl.filter(d=>!d.offscreen).length, longTaskStarts: tasks.filter(([t]) => inWindow(t)).length,
      longTaskMs: round(tasks.reduce((s,[t,d])=>s + Math.min(stop,t+d) - Math.max(start,t),0),3),
    }
    entries[key] = trace
    for (const [k,v] of Object.entries(trace)) metrics[key + '.' + k] = v
  }
  return {
    issues, metrics, windows: entries, geometry: {start:down.y,end:end.y,distance,stages:end.stages},
    firstPaintFrame, linkCountAtStart:part.startLinks, linkCountAtEnd:end.links,
    firstSurfaceProgram:firstSurface?.program, firstCopyStage:copies[0]?.stage,
    firstOffscreen:since(draws.find(d=>d.offscreen)),
    drawsByProgram:Object.fromEntries([...new Set(draws.map(d=>d.program))].map(k=>[k, draws.filter(d=>d.program===k).length])),
    copiesByStage:Object.fromEntries([...new Set(copies.map(c=>c.stage))].map(k=>[k, copies.filter(c=>c.stage===k).length])),
  }
}

async function sample(side, i) {
  const url = 'http://127.0.0.1:' + (side === 'a' ? 5221 : 5222)
  const row = { side, round: i, url, page: page.slug, phone, started: new Date().toISOString(),
    log: [], issues: [], ready: {}, windows: {}, phases: {} }
  const log = (level, text) => row.log.push({level, text: String(text).slice(0,300)})
  const browser = await launch()
  let tab
  try {
    tab = await openTab(browser, {phone, inject:[PROBE, '(' + install + ')()']})
    await tab.send('Network.setBlockedURLs', { urls:['*v.akalan.dev*', '*api.github.com*', '*api.open-meteo.com*'] })
    await tab.send('Log.enable')
    tab.on('Log.entryAdded', ({entry}) => { if (/warning|error/.test(entry.level)) log(entry.level, entry.text) })
    tab.on('Runtime.consoleAPICalled', e => {
      if (/warning|error/.test(e.type)) log(e.type, e.args.map(a=>a.value??a.description??'').join(' '))
    })
    tab.on('Runtime.exceptionThrown', e => log('exception', e.exceptionDetails.exception?.description??e.exceptionDetails.text))
    await tab.throttle(phone.cpu)
    await tab.goto(url + page.path)
    await tab.waitFor("document.fonts.status === 'loaded'")
    await sleep(page.settle)
    row.centeredY = await centre(tab)
    await sleep(900)
    await page.prepare?.(tab)
    async function swipe(label) {
      await tab.evaluate("__kit.open(" + JSON.stringify(label === 'first' ? 'idle' : 'idle2') + ")")
      await sleep(3000)
      await tab.evaluate('__replay.start(' + JSON.stringify(label) + ')')
      await sleep(300)
      await perform(tab,page)
      await sleep(page.after)
      return await tab.evaluate('__replay.stop()')
    }
    const first = row.windows.first = await swipe('first')
    if (!first.down || first.end.y - first.down.y <= 200) throw Error('Incomplete first scroll')
    const atEnd = row.ready.destination = await ready(tab, first.end.y, first.down.ts)
    if (!atEnd.ok) row.issues.push('ready check at destination failed')
    const mark = row.restore = await tab.evaluate('__replay.restore(' + row.centeredY + ')')
    const returned = row.ready.returned = await ready(tab,row.centeredY,mark.t)
    if (!returned.ok) row.issues.push('ready check at start failed')
    row.between = await tab.evaluate('__kit.glErrors()')
    if (row.between.length) row.issues.push('GL error between swipes')
    const second = row.windows.second = await swipe('second')
    if (returned.ok && (second.startLinks!==returned.last.links || second.startLinkTime!==returned.last.lastLink)) {
      row.issues.push('new program linked during replay idle')
    }
    if (!equal(first.end.stages,second.end.stages) || Math.abs(first.end.y-second.end.y)>2) row.issues.push('replay reached different tiles or offset')
    row.dump = await tab.evaluate('__kit.dump()')
    if (row.dump.hidden || row.dump.dpr !== phone.dpr) row.issues.push('invalid viewport state')
    for (const name of motionNames) {
      const phase = row.phases[name] = summarizeMotion(name,row.windows[name],row)
      row.issues.push(...phase.issues)
    }
  } catch (err) {
    row.issues.push(String(err.message??err).slice(0,320))
  } finally {
    await browser.close()
  }
  if (row.log.length) row.issues.push('page console or exception')
  row.ok = !row.issues.length
  return row
}

const summary = {
  phone, rounds, path: page.path, steps: page.steps, threshold: THRESHOLD,
  clocks: { settle:page.settle, afterCenter:900, idle:3000, beforeSwipe:300, afterSwipe:page.after },
  scope: [
    'All times in ms from trusted pointerdown.timeStamp unless labeled otherwise. Direct catalog navigation, margin swipe, explicit return and same swipe again.',
    'firstScroll is when the main-thread scroll listener observes changed scrollY. It does not measure when the compositor first moved pixels.',
    'toDraw is the kit default-framebuffer GL draw or GL-to-2D copy. toFrame is the ensuing rAF timestamp. Neither measures monitor presentation.',
    'Both positions must settle before replay. At least one currently visible stage canvas must receive a fresh copy after the gesture or return.',
    'All retained live programs must report linked. At least 500 ms since the latest link request and scroll event, then at least 300 ms without new links, offset changes or changed visible stage list.',
    'GL status queries for readiness occur only between motion windows. A fresh idle of 3000 ms follows the return check.',
    'early = [pointerdown,pointerdown+500ms), later = remaining motion through close. Long-task time is clipped to each window, task count uses start, calls use completed rAF records by frame timestamp except individual GL draws and copies.',
    'A drawing omitted after warm-up yields missing latency. Only four complete pairs can be interpreted. For workload counts lower does not by itself mean faster.',
    'Instrumentation includes extra passive timestamps. Results are separate from the standard timing and from the home-to-catalog transition.',
  ],
  rows: [], issues: [], results: {}, valid: false,
}
for (const [i,order] of rounds.entries()) for (const side of order) {
  const row = await sample(side,i)
  const path = file(side,i)
  write(path,row)
  const readyMs = Object.values(row.ready).map(r=>r.waitedMs)
  summary.rows.push({side,round:i,file:path.replaceAll('\\','/'),ok:row.ok,issues:row.issues,readyMs,phases:row.phases})
  if (!row.ok) summary.issues.push({side,round:i,issues:row.issues})
  const latency = motionNames.map(name => {
    const m = row.phases[name]?.metrics
    return m && [m.firstScroll,m.toDraw,m.toFrame,m.gapMax,m.copies].map(n=>round(n))
  })
  console.log(i,side,row.ok?'ok':row.issues,readyMs,latency)
}
for (const [i,order] of rounds.entries()) {
  const pair = summary.rows.filter(r=>r.round===i)
  if (pair.map(r=>r.side).join('') !== order) summary.issues.push({round:i,issues:['unexpected order']})
  if (!pair.every(r=>r.ok)) continue
  for (const phase of motionNames) {
    const [a,b] = pair.map(r=>r.phases[phase].geometry)
    if (!equal(a.stages,b.stages) || Math.abs(a.distance-b.distance)>2 || Math.abs(a.start-b.start)>1) {
      summary.issues.push({round:i,issues:[phase+': geometry mismatch']})
    }
  }
}
summary.valid = !summary.issues.length && summary.rows.length===8
if (summary.valid) {
  for (const phase of motionNames) {
    const values = side => summary.rows.filter(r=>r.side===side).map(r=>r.phases[phase].metrics)
    const comparison = compare(values('a'),values('b'))
    const keys = Object.keys(summary.rows[0].phases[phase].metrics)
    const incomplete = keys.filter(k=>comparison[k]?.n!==rounds.length)
    // A paired calculation may exist for just one observation. Preserve it as
    // diagnostic data, outside the accepted four-pair verdicts.
    summary.results[phase] = { incomplete,
      comparison:Object.fromEntries(Object.entries(comparison).filter(([,d])=>d.n===rounds.length)),
      partial:Object.fromEntries(Object.entries(comparison).filter(([,d])=>d.n!==rounds.length)),
    }
  }
}
write('summary.json',summary)
console.log('Catalog replay',summary.valid,summary.issues)
if (!summary.valid) process.exitCode=1
