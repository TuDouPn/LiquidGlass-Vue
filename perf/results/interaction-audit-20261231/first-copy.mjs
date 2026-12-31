// Identify the canvas behind load.firstGlass before interpreting page timings.
import assert from 'node:assert/strict'
import { launch, openTab, PHONE, sleep } from '../../lib/cdp.mjs'
import { centre, pageOf } from '../../kit/pages.mjs'
import { PROBE } from '../../kit/measure.mjs'

function track() {
  const seen = new Map()
  const observations = new WeakMap()
  const IO = window.IntersectionObserver
  window.IntersectionObserver = class extends IO {
    constructor(callback, options) {
      super((entries, observer) => {
        for (const e of entries) {
          if (e.target instanceof HTMLCanvasElement) {
            const changes = observations.get(e.target) ?? []
            changes.push({ ms: Math.round(performance.now()), top: e.boundingClientRect.top, visible: e.isIntersecting })
            observations.set(e.target, changes)
          }
        }
        callback.call(observer, entries, observer)
      }, options)
    }
  }
  const proto = CanvasRenderingContext2D.prototype
  const draw = proto.drawImage
  proto.drawImage = function (...args) {
    const count = __kit.win.n['g2d.drawImageGL']
    const result = draw.apply(this, args)
    if (__kit.win.n['g2d.drawImageGL'] !== count && !seen.has(this.canvas)) {
      seen.set(this.canvas, performance.now())
    }
    return result
  }
  window.copies = () => [...seen].map(([c, time]) => ({
    ms: Math.round(time),
    observations: observations.get(c),
    preview: c.closest('.docs-primary') ? 'main' : c.closest('#examples') ? 'variant' : 'other',
    slot: c.parentElement?.dataset.slot,
    label: c.closest('[data-slot=field]')?.querySelector('label')?.textContent,
  }))
}

const page = pageOf('slider')
for (let round = 1; round <= 4; round++) {
  for (const side of round % 2 ? ['a', 'b'] : ['b', 'a']) {
    const browser = await launch()
    try {
      const tab = await openTab(browser, { phone: { ...PHONE, dpr: 2 }, inject: [PROBE, '(' + track + ')()'] })
      const { evaluate, send } = tab
      await send('Network.setBlockedURLs', { urls: ['*v.akalan.dev*', '*api.github.com*', '*api.open-meteo.com*'] })
      await tab.throttle(6)
      await tab.goto('http://127.0.0.1:' + (side === 'a' ? 5221 : 5222) + page.path)
      await tab.waitFor("document.fonts.status === 'loaded'")
      await sleep(page.settle)
      const before = await evaluate(`(() => {
        const box = document.querySelector('.docs-primary [data-slot=slider-track]').getBoundingClientRect()
        return { top: box.top, bottom: box.bottom, height: innerHeight, copies: copies().length, ms: performance.now() }
      })()`)
      const scroll = await centre(tab)
      await sleep(900)
      const sample = await evaluate('({first: __kit.first.glass, copies: copies(), errors: __kit.glErrors(), hidden: document.hidden})')
      assert.ok(!sample.hidden && !sample.errors.length && sample.copies.some(c => c.preview === 'main'))
      assert.ok(Math.abs(sample.copies[0].ms - sample.first) < 4)
      console.log(JSON.stringify({ round, side, before, scroll, ...sample }))
    } finally { await browser.close() }
  }
}
