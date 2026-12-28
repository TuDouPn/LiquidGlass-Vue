// node perf/kit/check-reentry.mjs http://127.0.0.1:5222 perf/out/phase7/reentry.json
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { launch, openTab, PHONE, sleep } from '../lib/cdp.mjs'
import { centre, pageOf, perform } from './pages.mjs'

// Follow the private snapshot -> texture 0 -> presented canvas chain. Keep
// numeric records only. The slider replaces its snapshot after a long exit.
function instrument(slug) {
  const ids = new WeakMap(), info = [], copied = new WeakMap(), pending = new WeakMap()
  const views = new WeakMap(), units = new WeakMap()
  const identify = c => {
    if (!ids.has(c)) {
      ids.set(c, info.length)
      info.push({ id: info.length, width: c.width, height: c.height, resets: 0 })
    }
    return ids.get(c)
  }
  const proto = HTMLCanvasElement.prototype
  for (const prop of ['width', 'height']) {
    const descriptor = Object.getOwnPropertyDescriptor(proto, prop)
    Object.defineProperty(proto, prop, { ...descriptor, set(value) {
      const record = info[ids.get(this)]
      descriptor.set.call(this, value)
      if (!record) return
      if (record.width && record.height && !(this.width && this.height)) {
        record.resets++
        record.resetAt = performance.now()
      }
      record[prop] = this[prop]
    } })
  }
  const gl = WebGL2RenderingContext.prototype
  const activate = gl.activeTexture
  gl.activeTexture = function (unit) {
    units.set(this, unit)
    return activate.call(this, unit)
  }
  for (const method of ['texImage2D', 'texSubImage2D']) {
    const upload = gl[method]
    gl[method] = function (...args) {
      const source = args.at(-1)
      if ((units.get(this) ?? this.TEXTURE0) === this.TEXTURE0 && source instanceof HTMLCanvasElement) {
        const id = slug === 'slider' ? identify(source) : copied.get(source)
        if (id !== undefined) pending.set(this.canvas, id)
      }
      return upload.apply(this, args)
    }
  }
  const sources = new WeakMap()
  if (window.OffscreenCanvas?.prototype.transferToImageBitmap) {
    const transfer = OffscreenCanvas.prototype.transferToImageBitmap
    OffscreenCanvas.prototype.transferToImageBitmap = function () {
      const image = transfer.call(this)
      sources.set(image, this)
      return image
    }
  }
  const ctx = CanvasRenderingContext2D.prototype
  const draw = ctx.drawImage
  ctx.drawImage = function (source, ...args) {
    const result = draw.call(this, source, ...args)
    source = sources.get(source) ?? source
    if (!(source instanceof HTMLCanvasElement) && !(window.OffscreenCanvas && source instanceof OffscreenCanvas)) return result
    if (!this.canvas.isConnected) {
      // GlassLayer copies page.canvas into the staging layer at (ox, oy).
      if (args.length === 2 && !source.isConnected) copied.set(this.canvas, identify(source))
    } else {
      const v = views.get(this.canvas) ?? { paints: 0 }
      v.paints++
      v.buffer = identify(source)
      if (pending.has(source)) {
        v.id = pending.get(source)
        pending.delete(source)
      }
      views.set(this.canvas, v)
    }
    return result
  }
  const target = () => document.querySelector('.docs-primary .demo-stage canvas')
  window.paints = () => views.get(target())?.paints ?? 0
  window.inspectView = () => {
    const c = target()
    const v = views.get(c)
    const r = c.getBoundingClientRect()
    // Read a copy, never the original presentation canvas.
    const copy = document.createElement('canvas')
    copy.width = c.width
    copy.height = c.height
    const reader = copy.getContext('2d', { willReadFrequently: true })
    draw.call(reader, c, 0, 0)
    const px = reader.getImageData(0, 0, c.width, c.height).data
    let filled = 0
    for (let i = 3; i < px.length; i += 4) if (px[i]) filled++
    return { width: c.width, height: c.height, filled, paints: v.paints, visible: r.bottom > 0 && r.top < innerHeight,
      private: info[v.id], buffer: info[v.buffer], time: performance.now() }
  }
  window.leave = () => {
    const stage = target().closest('.demo-stage')
    let p = stage.parentElement
    while (p && !(p.scrollHeight > p.clientHeight && /auto|scroll/.test(getComputedStyle(p).overflowY))) p = p.parentElement
    const scroller = p ?? document.scrollingElement
    // Engine eviction starts on the intersection notification. Shader startup
    // and layout can delay that task well past the scroll request.
    window.leftAt = 0
    const observer = new IntersectionObserver(entries => {
      if (entries.at(-1).isIntersecting) return
      window.leftAt = performance.now()
      observer.disconnect()
    })
    // GlassLayer watches the host. Its canvas includes additional space for
    // the optical effects and may cross the edge at a different time.
    observer.observe(slug === 'button' ? target().parentElement : target())
    scroller.scrollBy({ top: 1260, behavior: 'instant' })
    return performance.now()
  }
}

const [base, out] = process.argv.slice(2)
if (!base || !out) throw new Error('Expected <url> <output.json>')
const phone = { ...PHONE, dpr: 2, cpu: 6 }
async function check(browser, slug) {
  const tab = await openTab(browser, { phone, inject: ['(' + instrument + ')(' + JSON.stringify(slug) + ')'] })
  const { send, evaluate, waitFor } = tab
  const errors = []
  tab.on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.exception?.description ?? e.exceptionDetails.text))
  tab.on('Runtime.consoleAPICalled', e => { if (e.type === 'error') errors.push(e.args[0]?.value) })
  const capture = async visible => {
    const s = await evaluate('inspectView()')
    assert.equal(s.visible, visible, JSON.stringify(s))
    assert.ok(s.filled && s.paints && s.private, JSON.stringify(s))
    return s
  }
  try {
    await send('Network.setBlockedURLs', { urls: ['*v.akalan.dev*', '*api.github.com*', '*api.open-meteo.com*'] })
    await tab.throttle()
    await tab.goto(base + '/components/' + slug)
    await waitFor("!!document.querySelector('.docs-primary .demo-stage canvas')")
    await centre(tab)
    await waitFor('paints() > 0')
    const results = []
    for (const delay of [300, 2800]) {
      const long = delay > 2000
      await sleep(1100)
      const before = await capture(true)
      assert.ok(before.private.width * before.private.height)
      const requested = await evaluate('leave()')
      await waitFor('window.leftAt > 0', 10000)
      const left = await evaluate('window.leftAt')
      await sleep(delay)
      const scheduled = await capture(false)
      // Retain the 2800 ms observation, even if a busy browser is late
      // executing the expiry task. The second observation diagnoses a late
      // release separately from a missing release.
      if (long && scheduled.private.resets === before.private.resets) {
        await waitFor('inspectView().private.resets > ' + before.private.resets, 4000)
      }
      const away = long && scheduled.private.resets === before.private.resets ? await capture(false) : scheduled
      assert.equal(away.private.id, before.private.id)
      assert.equal(away.private.resets - before.private.resets, long ? 1 : 0, JSON.stringify({ before, away, requested, left }))
      assert.equal(away.private.width * away.private.height === 0, long)
      await centre(tab)
      await waitFor('paints() > ' + away.paints, 5000)
      const back = await capture(true)
      assert.equal(back.private.width, before.private.width)
      assert.equal(back.private.height, before.private.height)
      if (!long) assert.equal(back.private.id, before.private.id)
      const action = slug === 'button' ? pageOf('button') : {
        steps: [['drag', { sel: '[data-slot=slider-track]' }, [long ? 0.83 : 0.42, 0.5], [long ? 0.2 : 0.85, 0.5], 24, 22]],
      }
      await perform(tab, action)
      const state = slug === 'button'
        ? "document.querySelector('.docs-primary button[aria-pressed]').getAttribute('aria-pressed')"
        : "Number(document.querySelector('.docs-primary [role=slider]').value)"
      const expected = slug === 'button' ? " === '" + !long + "'" : long ? ' < 40' : ' > 60'
      await waitFor(state + expected, 4000)
      results.push({ delay, notificationMs: left - requested, elapsed: away.time - left,
        releaseMs: long ? away.private.resetAt - left : undefined, late: scheduled !== away,
        scheduled: scheduled !== away ? scheduled : undefined, before, away, back, value: await evaluate(state) })
      console.log(slug, delay, results.at(-1))
    }
    let idle
    if (slug === 'button') {
      // Move every surface, including the fixed header, beyond the viewport.
      // The shared drawing buffer should shrink only when the whole engine is idle.
      await sleep(1100)
      const before = await capture(true)
      await evaluate("document.body.style.transform = 'translateY(300vh)'")
      await waitFor('inspectView().buffer.width === 1 && inspectView().buffer.height === 1', 6500)
      const hidden = await capture(false)
      await evaluate("document.body.style.removeProperty('transform')")
      await waitFor('paints() > ' + hidden.paints, 5000)
      const after = await capture(true)
      assert.equal(after.buffer.id, before.buffer.id)
      assert.ok(after.buffer.width >= after.width && after.buffer.height >= after.height)
      idle = { before, hidden, after }
    }
    assert.deepEqual(errors, [])
    return { results, idle, errors }
  } finally { await tab.close() }
}
const browser = await launch()
try {
  const report = { base, phone }
  for (const slug of ['button', 'slider']) report[slug] = await check(browser, slug)
  writeFileSync(out, JSON.stringify(report, null, 2) + '\n')
} finally { await browser.close() }
