// Browser checks for the shared control renderer. Run separately from timed comparisons.
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build, preview } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwind from '@tailwindcss/vite'
import { DESKTOP, launch, openTab, PHONE, sleep } from '../lib/cdp.mjs'

function probe() {
  for (const Canvas of [HTMLCanvasElement, window.OffscreenCanvas]) {
    if (!Canvas) continue
    const get = Canvas.prototype.getContext
    Canvas.prototype.getContext = function (kind, ...args) {
      const ctx = get.call(this, kind, ...args)
      if (kind === 'webgl2' && ctx) window.gl = ctx
      return ctx
    }
  }
  window.canvases = () => Array.from(document.querySelectorAll('form canvas'))
  window.pixels = async () => {
    // Read a copy to avoid changing the backing mode of the renderer's canvases.
    const rows = []
    for (const c of canvases()) {
      const ctx = new OffscreenCanvas(c.width, c.height).getContext('2d')
      ctx.drawImage(c, 0, 0)
      const bytes = ctx.getImageData(0, 0, c.width, c.height).data
      if (!bytes.some((v, i) => i % 4 === 3 && v > 0)) throw new Error('Blank control')
      const digest = await crypto.subtle.digest('SHA-256', bytes)
      rows.push([c.width, c.height, [...new Uint8Array(digest)].join('.')])
    }
    return rows
  }
}

async function checkFieldset({ evaluate, touch, mouse }, mobile) {
  const track = '[data-slot=slider-track]'
  const toggle = '[role=switch]'
  const disabled = value => evaluate('document.querySelector("fieldset").disabled = ' + value)
  const point = async (selector, fraction) => {
    return evaluate(`(() => {
      const r = document.querySelector('${selector}').getBoundingClientRect()
      return [r.left + r.width * ${fraction}, r.top + r.height / 2]
    })()`)
  }
  const press = mobile ? touch.bind(null, 'touchStart') : mouse.bind(null, 'mousePressed')
  const move = mobile ? touch.bind(null, 'touchMove') : mouse.bind(null, 'mouseMoved')
  const release = mobile ? touch.bind(null, 'touchEnd') : mouse.bind(null, 'mouseReleased')
  const model = '[controls.slider, controls.toggle]'
  const submitted = 'Object.fromEntries(new FormData(document.querySelector("form")))'
  await disabled(true)
  for (const selector of [track, toggle]) {
    await press(...await point(selector, 0.8))
    await release(...await point(selector, 0.8))
  }
  assert.deepEqual(await evaluate(model), [25, false], 'A disabled fieldset must block pointer input')
  assert.deepEqual(await evaluate(submitted), {})
  await disabled(false)
  for (const selector of [track, toggle]) {
    await press(...await point(selector, 0.25))
    await move(...await point(selector, 0.6))
    await disabled(true)
    await disabled(false)
    await move(...await point(selector, 0.9))
    await release(...await point(selector, 0.9))
  }
  assert.deepEqual(await evaluate(model), [60, false], 'Re-enabling must not resume a canceled drag')
  await press(...await point(toggle, 0.5))
  await disabled(true)
  await disabled(false)
  await release(...await point(toggle, 0.5))
  assert.equal(await evaluate('controls.toggle'), false, 'A canceled switch press must ignore its paired click')
  for (const selector of [track, toggle]) {
    await press(...await point(selector, 0.8))
    await release(...await point(selector, 0.8))
  }
  assert.deepEqual(await evaluate(submitted), { slider: '80', toggle: 'on', choice: 'first' })
  await evaluate('controls.slider = 25; controls.toggle = false')
}

async function run(browser, url) {
  const tab = await openTab(browser, { phone: { ...PHONE, dpr: 2 }, inject: ['(' + probe + ')()'] })
  const { send, evaluate, waitFor, touch } = tab
  const errors = []
  tab.on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.exception?.description ?? e.exceptionDetails.text))
  tab.on('Runtime.consoleAPICalled', e => {
    if (e.type === 'error') errors.push(e.args.map(a => a.value))
  })
  // Five canvases in DOM order: slider, switch, checkbox, radios 1 and 2.
  const ready = `window.gl && canvases().length === 5 && canvases().every(c =>
    c.style.visibility !== "hidden" &&
    c.width === Math.round(parseFloat(c.style.width) * devicePixelRatio) &&
    c.height === Math.round(parseFloat(c.style.height) * devicePixelRatio))`
  const update = patch => evaluate('Object.assign(controls, ' + JSON.stringify(patch) + '); true')
  const point = (selector, fraction = 0.5) => evaluate(`(() => {
    const r = document.querySelector('${selector}').getBoundingClientRect()
    return [r.left + r.width * ${fraction}, r.top + r.height / 2]
  })()`)
  const tap = async selector => {
    await touch('touchStart', ...await point(selector))
    await sleep(50)
    await touch('touchEnd')
  }
  const key = async (selector, key, code) => {
    await evaluate(`document.querySelector('${selector}').focus()`)
    for (const type of ['rawKeyDown', 'keyUp']) {
      await send('Input.dispatchKeyEvent', { type, key, code: key === ' ' ? 'Space' : key, windowsVirtualKeyCode: code })
    }
  }
  const track = '[data-slot=slider-track]'
  const model = '[controls.slider, controls.toggle, controls.box, controls.choice]'
  await tab.goto(url)
  await waitFor(ready, 60000)
  assert.equal((await evaluate('pixels()')).length, 5)
  await checkFieldset(tab, true)
  await key('[role=switch]', ' ', 32)
  assert.equal(await evaluate('controls.toggle'), true)
  await tap('[role=checkbox]')
  await waitFor('controls.box', 1500)
  await tap('[role=radio][aria-checked=false]')
  await touch('touchStart', ...await point(track, 0.25))
  for (const x of [1, 0, 0.75]) await touch('touchMove', ...await point(track, x))
  await touch('touchEnd')
  await waitFor('controls.slider === 75')
  await touch('touchStart', ...await point(track, 0.1))
  await waitFor('controls.slider === 10')
  await send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
  await waitFor('controls.slider === 75')
  await touch('touchStart', ...await point('[role=switch]', 0.9))
  await touch('touchMove', ...await point('[role=switch]', 0.1))
  await touch('touchEnd')
  assert.deepEqual(await evaluate(model), [75, false, true, 'second'])
  const toggle = '[role=switch]'
  for (const [action, activate] of [
    ['label', () => tap('[role=switch] ~ label')],
    ['Space', () => key(toggle, ' ', 32)],
    ['click()', () => evaluate('document.querySelector("[role=switch]").click()')],
  ]) {
    // A drag beyond the track can end with pointerup but no paired click.
    await touch('touchStart', ...await point(toggle, 0.15))
    await touch('touchMove', ...await point(toggle, 1.6))
    await touch('touchEnd')
    assert.equal(await evaluate('controls.toggle'), true, 'Drag outside the switch')
    await activate()
    assert.equal(await evaluate('controls.toggle'), false, action + ' after dragging outside the switch')
  }
  await tap(toggle)
  assert.equal(await evaluate('controls.toggle'), true, 'Tap toggles once')
  await tap(toggle)
  assert.equal(await evaluate('controls.toggle'), false, 'Second tap toggles back')
  console.log('Switch drag followed by label, Space or click() and consecutive taps OK')
  await key('[role=slider]', 'End', 35)
  await key('[role=checkbox]', ' ', 32)
  await key('[role=radio][aria-checked=true]', 'Home', 36)
  assert.deepEqual(await evaluate(model), [100, false, false, 'first'])
  await touch('touchStart', ...await point('[role=switch]', 0.1))
  await touch('touchMove', ...await point('[role=switch]', 0.9))
  await update({ disabled: true })
  await waitFor('document.querySelector("[role=switch]").disabled')
  await touch('touchEnd')
  for (const selector of [track, '[role=switch]', '[role=checkbox]', '[role=radio][aria-checked=false]']) await tap(selector)
  assert.deepEqual(await evaluate(model), [100, false, false, 'first'])
  console.log('Drag reversal, cancellation, touch, keyboard and disabled controls OK')

  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  const read = async patch => {
    await update(patch)
    await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))))')
    const rows = await evaluate('pixels()')
    assert.equal(rows.length, 5)
    return rows
  }
  const initial = await read({ disabled: false, slider: 50 })
  const checkSlider = async (bound, effective, position) => {
    const actual = await evaluate(`(() => {
      const input = document.querySelector('[role=slider]')
      const label = input.labels[0].nextElementSibling
      const track = input.closest('[data-slot=slider-track]').getBoundingClientRect()
      const thumb = input.getBoundingClientRect()
      return [controls.slider, input.valueAsNumber, input.getAttribute('aria-valuetext'),
        (label.querySelector('.sr-only') || label).textContent, new FormData(input.form).get('slider'),
        Math.round(100 * (thumb.left + thumb.width / 2 - track.left) / track.width)]
    })()`)
    const text = String(effective)
    assert.deepEqual(actual, [bound, effective, text, text, text, position], 'Slider model, range, ARIA, readout, form and thumb')
  }
  const capped = await read({ sliderProps: { max: 20 } })
  await checkSlider(50, 20, 100)
  const stepped = await read({ slider: 10, sliderProps: { max: 10, step: 3, rollValue: true } })
  await checkSlider(10, 9, 100)
  assert.deepEqual(stepped[0], capped[0], 'The last reachable step should fill the track')
  await touch('touchStart', ...await point(track, 0.47))
  await touch('touchEnd')
  await checkSlider(3, 3, 33)
  await update({ slider: 5 })
  await checkSlider(5, 6, 67)
  await key('[role=slider]', 'ArrowRight', 39)
  await checkSlider(9, 9, 100)
  await update({ slider: 0.26, sliderProps: { min: 0.0001, max: 0.7, step: 0.2 } })
  await checkSlider(0.26, 0.2001, 33)
  await update({ rejectSlider: true })
  await evaluate(`{
    const input = document.querySelector('[role=slider]')
    input.value = '0.4001'
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }`)
  await checkSlider(0.26, 0.2001, 33)
  await update({ slider: -5, sliderProps: { min: -1, max: 1 } })
  await checkSlider(-5, -1, 0)
  await update({ slider: 1e-16 })
  await checkSlider(1e-16, 0, 50)
  await update({ sliderProps: {}, rejectSlider: false })
  console.log('Slider effective values, stepped endpoints, fractional offset and parent rejection OK')
  // A cropped redraw must erase the previous thumb, track and shadow.
  const end = await read({ slider: 100, toggle: true, box: true, choice: 'second' })
  const start = await read({ slider: 0, toggle: false, box: false, choice: 'first' })
  for (const [i, row] of start.entries()) assert.notEqual(row[2], end[i][2], 'changed value ' + i)
  assert.deepEqual(await read({ slider: 50 }), initial, 'Endpoint reversal left stale pixels')
  const dark = await read({ theme: 'dark' })
  for (const i of [0, 1, 2, 4]) assert.notEqual(initial[i][2], dark[i][2], 'theme ' + i)
  const filled = await read({ toggle: true, box: true })
  const accent = await read({ color: '#e72450' })
  for (const i of [0, 1, 2, 3]) assert.notEqual(filled[i][2], accent[i][2], 'color ' + i)
  await evaluate("document.documentElement.style.setProperty('--accent', '#e72450')")
  assert.deepEqual(await read({ color: 'var(--accent)' }), accent, 'A CSS variable must draw the same color as its literal')
  await evaluate("document.querySelector('form').style.setProperty('--accent', '#007acc')")
  assert.deepEqual(await read({}), filled, 'An inherited color change must repaint idle controls')
  await send('Emulation.setEmulatedMedia', { features: [
    { name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'prefers-color-scheme', value: 'light' },
  ] })
  await evaluate(`document.head.appendChild(document.createElement('style')).textContent =
    '@media(prefers-color-scheme:dark){fieldset{--accent:#e72450}}'`)
  await waitFor("getComputedStyle(canvases()[0]).color==='rgb(0, 122, 204)'")
  await send('Emulation.setEmulatedMedia', { features: [
    { name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'prefers-color-scheme', value: 'dark' },
  ] })
  await waitFor("getComputedStyle(canvases()[0]).color==='rgb(231, 36, 80)'")
  assert.deepEqual(await read({}), accent, 'Media changes must repaint inherited colors')
  console.log('Literal, inherited and system theme colors match across controls')
  await read({ color: '#e72450' })
  const circle = await read({ shape: 'circle' })
  assert.notEqual(circle[2][2], accent[2][2])
  const large = await read({ size: 'lg' })
  large.forEach((row, i) => assert.ok(row[0] > circle[i][0]))
  // CDP can silently change DPR without dispatching either a media change
  // or a resize. Changing the viewport height by 1px forces the browser
  // notification without changing any control's CSS dimensions.
  await send('Emulation.setDeviceMetricsOverride', { width: PHONE.width, height: PHONE.height + 1, mobile: true, deviceScaleFactor: 1 })
  // Resize without a Vue update first: a prop change would hide a missing DPR listener.
  await waitFor(ready, 5000)
  const changed = await read({})
  changed.forEach((row, i) => assert.ok(Math.abs(2 * row[0] - large[i][0]) <= 1))
  await update({ mounted: false })
  await waitFor('!canvases().length')
  await update({ mounted: true })
  await waitFor(ready)
  assert.deepEqual(await read({}), changed, 'A fresh mount must match updated pixels')
  console.log('Theme, accent, shape, size, DPR, reduced motion and remount pixels OK')

  if (await evaluate('!!(window.loss = gl.getExtension("WEBGL_lose_context"))')) {
    await evaluate('loss.loseContext()')
    await waitFor('canvases().every(c => c.style.visibility === "hidden")')
    await evaluate("document.querySelector('[role=checkbox]').style.color = '#007acc'")
    await update({ color: 'var(--missing, currentColor)' })
    assert.ok(await evaluate(`(() => {
      const mark = document.querySelector('[role=checkbox] svg')
      return getComputedStyle(mark.parentElement).backgroundColor === 'rgb(0, 122, 204)' &&
        getComputedStyle(mark).stroke !== getComputedStyle(mark.parentElement).backgroundColor
    })()`), 'Fallback checkmark must remain visible on an inherited fill')
    await update({ color: '#e72450' })
    await evaluate('loss.restoreContext()')
    await waitFor(ready)
    assert.deepEqual(await read({}), changed, 'Restored pixels')
    console.log('Context loss fallback and restoration OK')
  }
  assert.equal(await evaluate('gl.getError()'), 0)
  assert.deepEqual(errors, [])
}

async function checkDesktop(browser, url) {
  const tab = await openTab(browser, { phone: { ...DESKTOP, dpr: 1.25 }, inject: ['(' + probe + ')()'] })
  await tab.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await tab.goto(url)
  const ready = `canvases().length === 5 && canvases().every(c => c.style.visibility !== "hidden" &&
    c.width === Math.round(parseFloat(c.style.width) * devicePixelRatio))`
  await tab.waitFor(ready)
  const read = async (slider, toggle) => tab.evaluate(`(async () => {
    Object.assign(controls, { slider: ${slider}, toggle: ${toggle}, box: ${toggle} })
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
    return pixels()
  })()`)
  const small = await read(1, true)
  await tab.evaluate('document.querySelector("form").style.width = "517px"')
  await tab.waitFor(`canvases()[0].width > ${small[0][0]} && (${ready})`, 5000)
  const wide = await read(1, true)
  await read(100, false)
  await read(0, false)
  assert.deepEqual(await read(1, true), wide, 'Fractional DPR reversal')
  await tab.evaluate('controls.mounted = false')
  await tab.waitFor('!canvases().length')
  await tab.evaluate('controls.mounted = true')
  await tab.waitFor(ready)
  assert.deepEqual(await read(1, true), wide, 'Full repaint after resizing')
  assert.equal(await tab.evaluate('gl.getError()'), 0)
  console.log('Desktop resize, fractional DPR and full repaint OK')
  // Mouse movement changes the specular highlights in the pixel comparisons above.
  await tab.goto(url)
  await tab.waitFor(ready)
  await checkFieldset(tab, false)
  console.log('Disabled fieldsets block mouse and touch input, including in-flight gestures')
}

const outDir = mkdtempSync(join(tmpdir(), 'controls-check-'))
const config = { root: resolve('perf/fixtures/check-controls'), configFile: false, logLevel: 'error', build: { outDir } }
let browser, server
try {
  await build({ ...config, plugins: [vue(), tailwind()] })
  server = await preview({ ...config, preview: { host: '127.0.0.1', port: 0 } })
  browser = await launch()
  await run(browser, server.resolvedUrls.local[0])
  await checkDesktop(browser, server.resolvedUrls.local[0])
} finally {
  await browser?.close()
  await server?.close()
  rmSync(outDir, { recursive: true, force: true })
}
