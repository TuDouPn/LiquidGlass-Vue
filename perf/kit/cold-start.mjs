// Compare production homepages with a fresh browser and shader cache on each visit.
// node perf/kit/cold-start.mjs <baseline URL> <candidate URL> <desktop|mobile|software> [rounds]
import assert from 'node:assert/strict'
import { DESKTOP, PHONE, launch, openTab } from '../lib/cdp.mjs'
import { compare } from './stats.mjs'

const [a, b, mode = 'desktop', rounds = '4'] = process.argv.slice(2)
assert.ok(a && b && ['desktop', 'mobile', 'software'].includes(mode) && Number.isInteger(+rounds) && +rounds > 0)
const phone = mode === 'mobile' ? { ...PHONE, dpr: 2 } : { ...DESKTOP, dpr: 1 }
const flags = ['--disable-gpu-shader-disk-cache', '--disable-extensions']
if (mode === 'software') flags.push('--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader')

function observe() {
  localStorage.setItem('liquidglass-vue-language', 'zh')
  const tasks = []
  const observer = new PerformanceObserver(list => tasks.push(...list.getEntries()))
  observer.observe({ type: 'longtask', buffered: true })
  const copies = new WeakSet()
  const proto = CanvasRenderingContext2D.prototype
  const draw = proto.drawImage
  // Track a real WebGL copy into each visible surface. Read pixels only after timing.
  const contexts = new WeakSet()
  const get = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (type, ...args) {
    const ctx = get.call(this, type, ...args)
    if (ctx && type === 'webgl2') contexts.add(this)
    return ctx
  }
  proto.drawImage = function (source, ...args) {
    const result = draw.call(this, source, ...args)
    if (contexts.has(source)) copies.add(this.canvas)
    return result
  }
  let last = 0, gap = 0, ready = 0, revealed = 0, intro = false
  const frame = () => {
    const now = performance.now()
    gap = Math.max(gap, now - last)
    last = now
    const curtain = document.querySelector('.brand-curtain')
    if (curtain?.classList.contains('is-active')) intro = true
    else if (intro && !revealed) revealed = now
    const hosts = [...document.querySelectorAll('.scene-controls, .materials, .scenes, .site-nav.glass-tab-bar')]
    const slider = document.querySelector('.clarity canvas')
    const surfaces = hosts.map(host => host.querySelector(':scope > canvas'))
    const complete = hosts.length >= 3 && hosts.every(host => host.hasAttribute('data-glass-ready')) &&
      surfaces.every(canvas => copies.has(canvas)) && copies.has(slider) && slider.style.visibility !== 'hidden'
    if (complete && !ready) ready = now
    if (!complete || !revealed || now < Math.max(ready, revealed) + 1800) return requestAnimationFrame(frame)
    tasks.push(...observer.takeRecords())
    observer.disconnect()
    proto.drawImage = draw
    HTMLCanvasElement.prototype.getContext = get
    const longest = Math.max(0, ...tasks.map(t => t.duration))
    const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime
    const metrics = { longest, gap: Math.round(gap), fcp: Math.round(fcp), glass: Math.round(ready), intro: Math.round(revealed) }
    const painted = [...surfaces, slider].every(c => {
      const pixels = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
      return pixels.some((v, i) => i % 4 === 3 && v > 0)
    })
    window.cold = { metrics, painted, count: surfaces.length + 1 }
  }
  requestAnimationFrame(frame)
}

async function measure(url) {
  const browser = await launch({ flags })
  const errors = []
  try {
    const tab = await openTab(browser, { phone, inject: ['(' + observe.toString() + ')()'] })
    tab.on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.text))
    tab.on('Runtime.consoleAPICalled', e => {
      if (e.type === 'error' || /GL_INVALID|CONTEXT_LOST|failed to link/i.test(e.args[0]?.value)) errors.push(e.args[0]?.value)
    })
    await tab.throttle()
    await tab.goto(url)
    await tab.waitFor('window.cold', 90000)
    const sample = await tab.evaluate('window.cold')
    const { gpu } = await browser.send('SystemInfo.getInfo')
    const renderer = gpu.auxAttributes.glRenderer
    assert.equal(/SwiftShader/i.test(renderer), mode === 'software', renderer)
    assert.ok(sample.painted && sample.metrics.fcp > 0, JSON.stringify(sample))
    // Exercise an actual control after the measurement window.
    await tab.evaluate("document.querySelector('.clarity [role=slider]').focus()")
    for (const type of ['rawKeyDown', 'keyUp']) {
      await tab.send('Input.dispatchKeyEvent', { type, key: 'End', code: 'End', windowsVirtualKeyCode: 35 })
    }
    await tab.waitFor("document.querySelector('.clarity').textContent.includes('100%')", 5000)
    assert.deepEqual(errors, [])
    return { ...sample, renderer, browser: (await browser.send('Browser.getVersion')).product }
  } finally {
    await browser.close()
  }
}

const results = { a: [], b: [] }
for (let i = 0; i < +rounds; ++i) {
  for (const side of i % 2 ? 'ba' : 'ab') {
    const sample = await measure(side === 'a' ? a : b)
    results[side].push(sample.metrics)
    console.log(JSON.stringify({ mode, round: i + 1, side, ...sample }))
  }
}
console.log(JSON.stringify({ mode, comparison: compare(results.a, results.b) }))
