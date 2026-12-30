// Texture readback is intentionally isolated from the A/B timings.
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build, preview } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwind from '@tailwindcss/vite'
import { DESKTOP, launch, openTab, PHONE, sleep } from '../lib/cdp.mjs'

function probe() {
  const layers = new WeakMap()
  const sizes = new WeakMap()
  const get = HTMLCanvasElement.prototype.getContext
  const draw = CanvasRenderingContext2D.prototype.drawImage
  // Both effects share one WebGL canvas. Remember the textures actually in
  // use when the engine presents a view, including frames with no upload.
  HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
    const ctx = get.call(this, kind, ...args)
    if (kind === 'webgl2' && ctx) window.gl = ctx
    return ctx
  }
  const storage = WebGL2RenderingContext.prototype.texStorage2D
  WebGL2RenderingContext.prototype.texStorage2D = function (...args) {
    storage.apply(this, args)
    sizes.set(this.getParameter(this.TEXTURE_BINDING_2D), args.slice(3))
  }
  CanvasRenderingContext2D.prototype.drawImage = function (source, ...args) {
    draw.call(this, source, ...args)
    const gl = window.gl
    if (source !== gl?.canvas || !this.canvas.isConnected) return
    const unit = gl.getParameter(gl.ACTIVE_TEXTURE)
    layers.set(this.canvas, [gl.TEXTURE0, gl.TEXTURE1].map(slot => {
      gl.activeTexture(slot)
      return gl.getParameter(gl.TEXTURE_BINDING_2D)
    }))
    gl.activeTexture(unit)
  }

  window.texture = async (id, labels = false) => {
    const selector = labels ? (id === 'tabs' ? ':scope > canvas:last-of-type' : '.bar-lens') : ':scope > canvas'
    const canvas = document.getElementById(id).querySelector(selector)
    const tex = layers.get(canvas)?.[Number(labels)]
    if (!sizes.has(tex) || !gl.isTexture(tex)) return null
    const [w, h] = sizes.get(tex)
    const previous = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
    const fb = gl.createFramebuffer()
    const bytes = new Uint8Array(w * h * 4)
    try {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb)
      gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
    } finally {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, previous)
      gl.deleteFramebuffer(fb)
    }
    if (!bytes.some((v, i) => i % 4 === 3 && v)) return null
    const digest = await crypto.subtle.digest('SHA-256', bytes)
    return w + 'x' + h + ':' + [...new Uint8Array(digest)].join('.')
  }
  window.paint = color => {
    const scene = document.querySelector('#scene')
    const ctx = scene.getContext('2d')
    ctx.fillStyle = color
    ctx.fillRect(0, 0, scene.width, scene.height)
  }
}

async function run(browser, url) {
  const tab = await openTab(browser, { phone: { ...PHONE, dpr: 2 }, inject: ['(' + probe + ')()'] })
  const { send, evaluate, waitFor, touch } = tab
  const errors = []
  tab.on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.exception?.description ?? e.exceptionDetails.text))
  tab.on('Runtime.consoleAPICalled', e => { if (e.type === 'error') errors.push(e.args.map(a => a.value)) })
  await tab.goto(url)
  const ready = 'document.querySelector("#tabs[data-glass-ready]") && document.querySelector("#bar[data-glass-ready]")'
  const update = patch => evaluate('Object.assign(window.tabs, ' + JSON.stringify(patch) + '); true')
  const options = id => id === 'tabs' ? '#tabs [role=radio]' : '#bar [data-glass-option]'
  const point = (id, index) => evaluate(`(() => {
    const r = document.querySelectorAll('${options(id)}')[${index}].getBoundingClientRect()
    return [r.x + r.width / 2, r.y + r.height / 2]
  })()`)
  const key = async (key, code) => {
    for (const type of ['rawKeyDown', 'keyUp']) {
      await send('Input.dispatchKeyEvent', { type, key, code: key === ' ' ? 'Space' : key, windowsVirtualKeyCode: code })
    }
  }
  const cancel = () => send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
  const resting = '!document.querySelector("[data-glass-moving], [data-glass-animating], [data-glass-preview]")'
  await waitFor(ready, 60000)
  const model = '[window.tabs.selection, window.tabs.destination]'
  await evaluate("document.querySelector('#tabs [role=radio]').focus()")
  await key('ArrowRight', 39)
  await evaluate("document.querySelector('#bar [data-glass-option]').focus()")
  await key('ArrowRight', 39)
  assert.equal(await evaluate('document.activeElement.ariaLabel'), 'Year')
  await key(' ', 32)
  await waitFor('window.tabs.selection === "b" && window.tabs.destination === "c"')
  for (const id of ['tabs', 'bar']) {
    const start = await point(id, id === 'tabs' ? 1 : 2)
    const end = await point(id, 0)
    await touch('touchStart', ...start)
    for (const [x, y] of [end, start, end]) await touch('touchMove', x, y)
    await touch('touchEnd')
  }
  await waitFor('window.tabs.selection === "a" && window.tabs.destination === "a"')
  await waitFor(resting)
  for (const id of ['tabs', 'bar']) {
    await touch('touchStart', ...await point(id, 0))
    await touch('touchMove', ...await point(id, 2))
    await cancel()
  }
  await touch('touchStart', ...await point('bar', 0))
  await touch('touchMove', ...await point('bar', 1))
  await touch('touchEnd')
  await waitFor(resting)
  assert.deepEqual(await evaluate(model), ['a', 'a'])
  console.log('Keyboard navigation, fast reversal, cancellation and disabled release OK')

  for (const id of ['tabs', 'bar']) {
    const [x, y] = await point(id, 0)
    await touch('touchStart', x, y)
    const read = async patch => {
      await update(patch)
      // Repaint an already active lens without changing its selected label.
      await touch('touchMove', x + 8, y)
      await touch('touchMove', x, y)
      await sleep(350)
      const hash = await evaluate(`texture('${id}', true)`)
      assert.ok(hash, id + ' blank label layer')
      return hash
    }
    await waitFor(`texture('${id}', true).then(Boolean)`, 60000)
    const initial = await read({})
    const path = await evaluate('window.tabs.icon')
    const changed = await read({ first: '日历' })
    assert.notEqual(changed, initial, id + ' stale text')
    assert.notEqual(await read({ icon: 'M2 2L18 18H2Z' }), changed, id + ' stale SVG')
    assert.equal(await read({ first: 'Day', icon: path }), initial, id + ' restored labels')
    await cancel()
    await waitFor(resting)
  }
  console.log('Active lens label and icon texture changes and restoration OK')

  const pair = 'Promise.all([texture("tabs"), texture("bar")])'
  const refresh = 'document.querySelectorAll("main [data-glass-host]").forEach(el => el.dispatchEvent(new Event("glass-refresh")))'
  const sample = async () => {
    await waitFor(pair + '.then(a => a.every(Boolean))')
    return evaluate(pair)
  }
  const changedFrom = async before => {
    await waitFor(pair + '.then(a => a.every((v,i) => v && v !== ' + JSON.stringify(before) + '[i]))', 6000)
    return sample()
  }
  const base = await sample()
  await evaluate('document.body.style.backgroundColor = "#154ddc"; ' + refresh)
  const blue = await changedFrom(base)
  await evaluate('document.body.style.backgroundColor = ""; ' + refresh)
  await waitFor(pair + '.then(a => JSON.stringify(a) === ' + JSON.stringify(JSON.stringify(base)) + ')')
  await evaluate('document.querySelector("#scene").hidden = false; paint("#10c880")')
  await update({ live: true })
  await waitFor(ready)
  const green = await changedFrom(base)
  await evaluate('paint("#f3ba16")')
  await changedFrom(green)
  await evaluate('paint("#10c880")')
  await waitFor(pair + '.then(a => JSON.stringify(a) === ' + JSON.stringify(JSON.stringify(green)) + ')')
  assert.notDeepEqual(green, blue)
  console.log('Static refresh and live canvas changes without DOM mutations OK')

  await update({ live: false, surface: 'hybrid', size: 'lg', orientation: 'vertical' })
  await evaluate('document.documentElement.classList.add("dark"); document.querySelector("main").style.width = "285px"')
  await waitFor(ready)
  await waitFor(pair + '.then(a => a.every((v,i) => v && v.split(":")[0] !== ' + JSON.stringify(green.map(key => key.split(':')[0])) + '[i]))')
  const sceneSize = () => evaluate('(() => { const r = document.querySelector("#scene").getBoundingClientRect(); return [r.width, r.height] })()')
  const resized = await sample()
  assert.deepEqual(await sceneSize(), [PHONE.width, PHONE.height])
  const remount = async () => {
    await update({ mounted: false })
    await waitFor('!document.querySelector("main canvas")')
    await update({ mounted: true })
    await waitFor(ready, 60000)
    assert.deepEqual(await sceneSize(), [PHONE.width, PHONE.height])
    assert.deepEqual(await sample(), resized, 'Background textures must match a fresh mount')
  }
  await remount()
  assert.equal(await evaluate('gl.getError()'), 0)
  if (await evaluate('!!(window.loss = gl.getExtension("WEBGL_lose_context"))')) {
    await evaluate('loss.loseContext()')
    await waitFor('!document.querySelector("[data-glass-ready]")')
    await evaluate('document.querySelectorAll("#bar [data-glass-option]")[2].click()')
    assert.equal(await evaluate('window.tabs.destination'), 'c')
    await update({ destination: 'a' })
    // The shared lens engine retires lost contexts. New views create a fresh one.
    await remount()
    assert.equal(await evaluate('gl.isContextLost()'), false)
  }
  assert.equal(await evaluate('gl.getError()'), 0)
  assert.deepEqual(errors, [])
  console.log('Dark hybrid, vertical layout, resize, remount, context loss and new engine OK')
  await tab.close()
}

async function desktop(browser, url, fallback) {
  const inject = fallback ? [`(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      return type === 'webgl2' ? null : get.call(this, type, ...args)
    }
  })()`] : []
  const tab = await openTab(browser, { phone: DESKTOP, inject })
  const errors = []
  tab.on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.text))
  tab.on('Runtime.consoleAPICalled', e => { if (e.type === 'error') errors.push(e.args.map(a => a.value)) })
  await tab.goto(url)
  await tab.waitFor('window.tabs && document.querySelector("#bar [data-glass-option]")')
  if (!fallback) await tab.waitFor('document.querySelectorAll("[data-glass-ready]").length >= 2')
  const choose = async (index, expected) => {
    for (const selector of ['#tabs [role=radio]', '#bar [data-glass-option]']) {
      const at = await tab.evaluate(`(() => {
        const r = document.querySelectorAll('${selector}')[${index}].getBoundingClientRect()
        return [r.left + r.width / 2, r.top + r.height / 2]
      })()`)
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await tab.mouse(type, ...at)
    }
    await tab.waitFor(`window.tabs.selection === '${expected}' && window.tabs.destination === '${expected}'`)
    await tab.waitFor('!document.querySelector("[data-glass-moving], [data-glass-animating], [data-glass-preview]")')
  }
  await choose(2, 'c')
  await tab.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await choose(0, 'a')
  if (fallback) assert.equal(await tab.evaluate('document.querySelectorAll("[data-glass-ready]").length'), 0)
  assert.deepEqual(errors, [])
  await tab.close()
  console.log('Desktop mouse and reduced motion OK', fallback ? 'without WebGL2' : 'with WebGL2')
}

const outDir = mkdtempSync(join(tmpdir(), 'tabs-check-'))
const config = { root: resolve('perf/fixtures/check-tabs'), configFile: false, logLevel: 'error', build: { outDir } }
let browser, server
try {
  await build({ ...config, plugins: [vue(), tailwind()] })
  server = await preview({ ...config, preview: { host: '127.0.0.1', port: 0 } })
  browser = await launch()
  await run(browser, server.resolvedUrls.local[0])
  for (const fallback of [false, true]) await desktop(browser, server.resolvedUrls.local[0], fallback)
} finally {
  await browser?.close()
  await server?.close()
  rmSync(outDir, { recursive: true, force: true })
}
