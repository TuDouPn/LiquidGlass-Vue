// Compare the private badge thumbnail before/after refresh and across viewport changes.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { launch, openTab, PHONE, sleep } from '../lib/cdp.mjs'

function track() {
  const sizes = new WeakMap(), copied = new WeakMap(), uploaded = new WeakMap(), thumbnails = new WeakMap()
  for (const key of ['width','height']) {
    const proto = HTMLCanvasElement.prototype
    const d = Object.getOwnPropertyDescriptor(proto, key)
    Object.defineProperty(proto, key, { ...d, set(value) {
      if (this[key] === value && value) sizes.set(this, (sizes.get(this) ?? 0) + 1)
      d.set.call(this, value)
    } })
  }
  const ctx = CanvasRenderingContext2D.prototype
  const draw = ctx.drawImage
  ctx.drawImage = function (source, ...args) {
    const result = draw.call(this, source, ...args)
    if (this.canvas.isConnected && uploaded.has(source)) thumbnails.set(this.canvas, uploaded.get(source))
    if (!this.canvas.isConnected && args.length === 4 && source instanceof HTMLCanvasElement &&
        source.width === Math.round(args[2] / 4) && source.height === Math.round(args[3] / 4)) copied.set(this.canvas, source)
    return result
  }
  const gl = WebGL2RenderingContext.prototype
  const upload = gl.texSubImage2D
  gl.texSubImage2D = function (...args) {
    if (copied.has(args.at(-1))) uploaded.set(this.canvas, copied.get(args.at(-1)))
    return upload.apply(this, args)
  }
  window.badge = () => {
    const canvas = document.querySelector('.docs-primary span[data-glass-host]:has([data-glass-marquee]) > canvas')
    const small = thumbnails.get(canvas)
    return small && { pixels: small.width * small.height, sameSizeWrites: sizes.get(small) ?? 0,
      display: canvas.width * canvas.height, hash: canvas.toDataURL().split("").reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261) }
  }
}

const [out, ...urls] = process.argv.slice(2)
const browser = await launch()
const data = []
try {
  for (const url of urls) {
    const tab = await openTab(browser, { phone: { ...PHONE, dpr: 2 }, inject: ['(' + track + ')()'] })
    const errors = []
    tab.on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.text))
    await tab.throttle(6)
    await tab.goto(url + '/components/badge')
    await tab.waitFor("document.querySelector('.docs-primary [data-glass-marquee]')")
    await tab.evaluate("document.querySelector('.docs-primary [data-glass-marquee]').closest('[data-glass-host]').scrollIntoView({block:'center',behavior:'instant'})")
    await tab.waitFor('badge()?.pixels > 0')
    await sleep(700)
    const read = () => tab.evaluate('badge()')
    const start = await read()
    await sleep(2100)
    const active = await read()
    assert.notEqual(start.hash, active.hash)
    await tab.evaluate("document.body.style.transform='translateY(300vh)'")
    await sleep(450)
    const short = await read()
    assert.equal(short.pixels, active.pixels)
    await tab.waitFor('badge().pixels === 0', 5500)
    const long = await read()
    assert.equal(long.display, active.display)
    await tab.evaluate("document.body.style.removeProperty('transform')")
    await tab.waitFor('badge().pixels > 0')
    await sleep(750)
    const back = await read()
    assert.equal(back.pixels, start.pixels)
    assert.notEqual(back.hash, long.hash)
    assert.deepEqual(errors, [])
    const writes = active.sameSizeWrites - start.sameSizeWrites
    data.push({ url, start, active, short, long, back, writes })
    console.log(url, writes, 'same-size writes')
    await tab.close()
  }
  assert.equal(data.at(-1).writes, 0)
  writeFileSync(out, JSON.stringify(data, null, 2) + '\n')
} finally { await browser.close() }
