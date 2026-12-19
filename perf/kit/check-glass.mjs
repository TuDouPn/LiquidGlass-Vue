// Isolated production fixture. The website and the published package do not import it.
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import vue from '@vitejs/plugin-vue'
import tailwind from '@tailwindcss/vite'
import { build, preview } from 'vite'
import { PHONE, launch, openTab, sleep } from '../lib/cdp.mjs'
import { clockSource } from '../lib/clock.mjs'
import { decodePng } from '../lib/png.mjs'
import { checkInteractions } from './check-interactions.mjs'

const outDir = mkdtempSync(join(tmpdir(), 'glass-check-'))
const fixture = 'perf/fixtures/glass.html'
const config = { configFile: false, publicDir: false, logLevel: 'error', build: { outDir, rollupOptions: { input: fixture } } }
let server, browser
try {
  await build({ ...config, plugins: [vue(), tailwind()] })
  server = await preview({ ...config, preview: { host: '127.0.0.1', port: 0 } })
  browser = await launch()
  const tab = await openTab(browser, { phone: { ...PHONE, dpr: 2 } })
  await tab.throttle(PHONE.cpu)
  const check = fn => tab.evaluate('(' + fn.toString() + ')()')
  const url = server.resolvedUrls.local[0] + fixture
  const open = async query => {
    await tab.goto(url + query)
    await tab.waitFor("window.drawDom && document.querySelector('button[data-glass-ready]')")
  }
  await open('')
  const lines = await check(() => {
    const copy = document.querySelector('#copy')
    const mark = document.querySelector('#mark')
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    const results = []
    for (const mode of ['slice', 'clone']) {
      mark.style.boxDecorationBreak = mode
      const origin = copy.getBoundingClientRect()
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      window.drawDom(ctx, copy, { origin })
      const pixel = (x, y) => [...ctx.getImageData(x - origin.left, y - origin.top, 1, 1).data]
      const rects = [...mark.getClientRects()]
      const first = rects[0]
      results.push({
        lines: rects.length, before: pixel(first.left - 5, first.top + 5)[3],
        fill: rects.every(r => pixel(r.left + 3, r.top + 4)[0] === 255),
        underline: rects.every(r => pixel(r.left + 3, r.bottom - 1)[2] === 255),
      })
    }
    return results
  })
  for (const line of lines) assert.ok(line.lines >= 2 && !line.before && line.fill && line.underline, JSON.stringify(line))
  console.log('Wrapped inline backgrounds and borders OK')
  const point = selector => tab.evaluate(`(() => {
    const r = document.querySelector('${selector}').getBoundingClientRect()
    return [r.x + r.width / 2, r.y + r.height / 2]
  })()`)
  const [x, y] = await point('button')
  const width = () => tab.evaluate("document.querySelector('button canvas').width")
  const start = await width()
  await tab.touch('touchStart', x, y)
  await sleep(350)
  await tab.touch('touchMove', x + 110, y)
  await tab.waitFor(`document.querySelector('button canvas').width > ${start}`, 3000)
  await tab.touch('touchEnd', x + 110, y)
  await tab.waitFor(`document.querySelector('button canvas').width === ${start}`, 3000)
  console.log('Button canvas stretches and settles OK')
  // Instrument only the gather field, not other components sharing the renderer.
  const uploads = await check(async () => {
    const keep = document.querySelector('button')
    const point = { x: 160, y: 200 }
    const options = { keep, skip: element => element === keep }
    const proto = WebGL2RenderingContext.prototype
    const upload = proto.texSubImage2D
    let count = 0
    proto.texSubImage2D = function (...args) {
      if (this.canvas.hasAttribute('data-glass-gather')) count++
      return upload.apply(this, args)
    }
    const results = []
    try {
      for (const changed of [false, true]) {
        const stop = window.warmLean(point, options, () => {})
        const before = count
        if (changed) document.querySelector('#mark').textContent = 'New text'
        await Promise.resolve()
        const lean = window.leanPage(point, options)
        results.push({ active: !!lean, extra: count - before })
        lean?.end()
        stop()
      }
    } finally {
      proto.texSubImage2D = upload
    }
    return results
  })
  assert.deepEqual(uploads, [{ active: true, extra: 0 }, { active: true, extra: 1 }])
  console.log('First pull reuses the texture, then a text change invalidates it')
  const photo = await check(async () => {
    const source = document.createElement('canvas')
    source.width = 4096
    source.height = 6144
    const brush = source.getContext('2d')
    brush.fillStyle = '#08c'
    brush.fillRect(0, 0, source.width, source.height)
    const blob = await new Promise(resolve => source.toBlob(resolve, 'image/jpeg'))
    source.width = source.height = 0
    const url = URL.createObjectURL(blob)
    const box = document.createElement('div')
    box.style.cssText = 'width:180px;height:120px;background:center / cover no-repeat url(' + url + ')'
    document.body.prepend(box)
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    const draw = ctx.drawImage.bind(ctx)
    const sizes = []
    ctx.drawImage = (image, ...args) => {
      if (image instanceof ImageBitmap) sizes.push(image.width * image.height)
      draw(image, ...args)
    }
    try {
      const sample = () => new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Large image was never painted')), 8000)
        const paint = () => {
          ctx.clearRect(0, 0, 300, 150)
          window.drawDom(ctx, box, { origin: box.getBoundingClientRect(), onStale: paint })
          if (ctx.getImageData(10, 10, 1, 1).data[2] > 190) {
            clearTimeout(timeout)
            resolve()
          }
        }
        paint()
      })
      await sample()
      await sample()
      return sizes
    } finally {
      box.remove()
      URL.revokeObjectURL(url)
    }
  })
  assert.ok(photo.length === 2 && photo.every(pixels => pixels <= 4_000_000), JSON.stringify(photo))
  console.log('4096×6144 JPEG painted twice from a', photo[0], 'pixel bitmap')
  for (const [color, from, light] of [['white', 'center', 1], ['black', 'left', 0]]) {
    await open('')
    await tab.evaluate(`document.body.style.backgroundColor = '${color}'; window.direction = '${from}'`)
    const result = await check(async () => {
      const button = document.querySelector('button')
      const proto = WebGL2RenderingContext.prototype
      const locate = proto.getUniformLocation
      const set = proto.uniform1f
      const flags = new WeakSet()
      const values = new Set()
      // Keep references so detached canvases still holding full-size buffers fail the check.
      const surfaces = new Set()
      const observer = new MutationObserver(records => {
        for (const record of records) for (const node of record.addedNodes) {
          if (node instanceof HTMLCanvasElement && node.hasAttribute('data-glass-skip')) surfaces.add(node)
        }
      })
      observer.observe(document.body, { childList: true })
      proto.getUniformLocation = function (program, name) {
        const location = locate.call(this, program, name)
        if (location && name === 'uLight') flags.add(location)
        return location
      }
      proto.uniform1f = function (location, value) {
        if (flags.has(location)) values.add(value)
        return set.call(this, location, value)
      }
      let changes = 0
      try {
        const options = { ...window.sweepFrom(button, window.direction), change: () => { changes++ } }
        const accepted = window.sweepPage({ ...options, work: Promise.reject(new Error('cancel')) })
        await new Promise(resolve => setTimeout(resolve, 120))
        if (!accepted || changes || button.inert) throw new Error('Failed work must unlock without changing the page')
        // A second turn has to recreate its textures on the same renderer.
        for (let turn = 1; turn <= 2; turn++) {
          surfaces.clear()
          if (!window.sweepPage({ ...options, work: Promise.resolve() })) throw new Error('No sweep')
          const start = performance.now()
          while (changes < turn || button.inert || document.querySelector('[data-sweep-band], html[data-sweep]')) {
            if (performance.now() - start > 8000) throw new Error('Sweep did not finish')
            await new Promise(requestAnimationFrame)
          }
          if (!surfaces.size || [...surfaces].some(canvas => canvas.isConnected || canvas.width * canvas.height > 1)) {
            throw new Error('Expected all sweep canvases to be detached and released')
          }
        }
        return { flags: [...values], changes }
      } finally {
        observer.disconnect()
        proto.getUniformLocation = locate
        proto.uniform1f = set
      }
    })
    assert.deepEqual(result, { flags: [light], changes: 2 })
    console.log(color, from, 'wave, rejected work and buffer cleanup OK')
  }
  let shortListMs
  for (const rows of [8, 40, 80]) {
    await open('?rows=' + rows)
    await sleep(400)
    const p = await point('[role=combobox]')
    await tab.evaluate('window.started = performance.now()')
    await tab.touch('touchStart', ...p)
    await tab.touch('touchEnd', ...p)
    const elapsed = await check(() => new Promise(resolve => {
      let locked = false
      function tick() {
        const list = document.querySelector('[role=listbox]')
        const dt = performance.now() - window.started
        if (list && getComputedStyle(list).overflowY === 'hidden') locked = true
        if (locked && list && getComputedStyle(list).overflowY === 'auto') return resolve(Math.round(dt))
        if (dt > 10000) return resolve(null)
        requestAnimationFrame(tick)
      }
      tick()
    }))
    assert.ok(elapsed, 'list did not unlock')
    shortListMs ??= elapsed
    assert.ok(elapsed < shortListMs + 1000, 'scroll lock grows with list length')
    console.log(rows, 'options, scroll unlocked after', elapsed, 'ms')
    const last = await check(() => {
      const list = document.querySelector('[role=listbox]')
      list.scrollTop = list.scrollHeight
      const option = [...list.querySelectorAll('[role=option]')].at(-1)
      const r = option.getBoundingClientRect()
      return [r.x + r.width / 2, r.y + r.height / 2, getComputedStyle(option).opacity]
    })
    assert.equal(last[2], '1')
    await tab.touch('touchStart', last[0], last[1])
    await tab.touch('touchEnd', last[0], last[1])
    await tab.waitFor(`document.querySelector('[role=combobox]').textContent.includes('Row ${rows - 1}')`, 3000)
    await tab.waitFor("document.querySelector('[role=combobox]').getAttribute('aria-expanded') === 'false'", 4000)
  }

  await open('?swipe')
  // Stay on the visible part of the card, even with both actions exposed.
  const [origin, rowY] = await check(() => {
    const rect = document.querySelector('.glass-swipe-card').getBoundingClientRect()
    return [rect.left + 18, rect.top + rect.height / 2]
  })
  async function swipe(input, distances, expected, releaseMove = false) {
    const mouse = (type, dx) => tab.send('Input.dispatchMouseEvent', {
      type, x: origin + dx, y: rowY, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1,
    })
    const touch = (type, dx) => tab.touch(type, origin + dx, rowY)
    await (input === 'mouse' ? mouse('mousePressed', 0) : touch('touchStart', 0))
    for (const dx of distances) {
      await (input === 'mouse' ? mouse('mouseMoved', dx) : touch('touchMove', dx))
      await sleep(50)
    }
    const end = distances.at(-1)
    // Some desktop drags deliver one last move with buttons=0 before pointerup.
    if (releaseMove) await tab.mouse('mouseMoved', origin + end, rowY)
    await (input === 'mouse' ? mouse('mouseReleased', end) : touch('touchEnd', end))
    await sleep(350)
    assert.equal(await tab.evaluate("document.querySelector('.glass-swipe-toggle').ariaExpanded"), String(expected), input + ' ' + distances)
  }
  await swipe('touch', [-24, -21], true)
  await swipe('touch', [24], false)
  await swipe('touch', [-32, -12], false)
  await swipe('mouse', [-2, -3], false)
  await swipe('mouse', [-6], true)
  await swipe('mouse', [6], false)
  await swipe('mouse', [-48, -39], true)
  await swipe('mouse', [22, 10], false)
  await swipe('mouse', [5, -9], true)
  await swipe('mouse', [14], false)

  // Reproduce desktop Chrome losing capture before it delivers the button release.
  await check(() => {
    const track = document.querySelector('.glass-swipe-track')
    window.releaseOrder = []
    track.addEventListener('pointermove', event => track.releasePointerCapture(event.pointerId), { once: true })
    track.addEventListener('lostpointercapture', () => window.releaseOrder.push('lost'), { once: true })
    window.addEventListener('pointerup', () => window.releaseOrder.push('up'), { once: true, capture: true })
  })
  await swipe('mouse', [-20, -32], true, true)
  assert.deepEqual(await check(() => window.releaseOrder), ['lost', 'up'])
  console.log('Short mouse and touch swipes, release jitter and direction changes OK')
  // A canvas readback misses CSS clipping. Sample the actual shadow across
  // the track's bottom edge while the last action is held down.
  await tab.waitFor("document.querySelector('.glass-swipe-action:last-child[data-glass-ready]')")
  const [ax, ay] = await point('.glass-swipe-action:last-child')
  const edge = await check(() => document.querySelector('.glass-swipe-track').getBoundingClientRect().bottom)
  await tab.mouse('mouseMoved', ax, ay)
  await tab.mouse('mousePressed', ax, ay)
  await sleep(500)
  const shot = await tab.send('Page.captureScreenshot', { format: 'png' })
  await tab.mouse('mouseReleased', ax, ay)
  const pixels = decodePng(Buffer.from(shot.data, 'base64'))
  const scale = pixels.width / PHONE.width
  const shadow = Array.from({ length: Math.round(12 * scale) }, (_, i) => {
    const row = Math.round((edge - 1) * scale) + i
    return pixels.data[4 * (row * pixels.width + Math.round(ax * scale)) + 1]
  })
  assert.ok(shadow[0] < 250 && shadow.at(-1) >= 253 &&
    shadow.slice(1).every((value, i) => Math.abs(value - shadow[i]) < 10), 'Clipped action shadow: ' + shadow)
  console.log('Swipe action shadow fades past the track edge OK')
  await check(() => {
    document.querySelector('.glass-swipe-list').style.width = '202px'
    const toggle = document.querySelector('.glass-swipe-toggle')
    if (toggle.ariaExpanded !== 'true') toggle.click()
    toggle.focus()
  })
  await sleep(350)
  for (let i = 0; i < 2; i++) {
    for (const type of ['rawKeyDown', 'keyUp']) {
      await tab.send('Input.dispatchKeyEvent', { type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 })
    }
  }
  await tab.waitFor(`(() => {
    const lane = document.querySelector('.glass-swipe-actions')
    const button = lane.lastElementChild
    const bounds = lane.getBoundingClientRect()
    const rect = button.getBoundingClientRect()
    return button === document.activeElement && lane.scrollLeft > 0 && !lane.scrollTop &&
      rect.left >= bounds.left && rect.right <= bounds.right
  })()`, 3000)
  console.log('Keyboard focus reveals the last action in a narrow swipe list OK')
  await tab.send('Page.addScriptToEvaluateOnNewDocument', { source: clockSource() })
  await open('?swipe&dismiss')
  await tab.waitFor("document.querySelector('.glass-swipe-card[data-glass-ready]')")
  const exit = await check(async () => {
    const list = document.querySelector('.glass-swipe-list')
    const [first, second, third] = list.children
    const y = el => el.getBoundingClientRect().top
    const before = y(second)
    const target = y(first)
    __clock.freeze()
    first.querySelector('.glass-swipe-toggle').click()
    await __clock.frame(2, 150)
    const remove = first.querySelector('.glass-swipe-action:last-child')
    remove.focus()
    remove.click()
    await Promise.resolve()
    await __clock.frame(2, 95)
    const canvas = first.querySelector(':scope > canvas')
    const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
    const leaving = first.inert && first.querySelector('[data-glass-ready]') &&
      pixels.some(value => value > 0) && document.activeElement === second.querySelector('.glass-swipe-toggle')
    const between = target < y(second) && y(second) < before
    await __clock.frame(2, 180)
    const settled = !first.isConnected && Math.abs(y(second) - target) < 0.5 && list.childElementCount === 2
    const saved = messages.value[0]
    messages.value.shift()
    await __clock.frame(1, 40)
    messages.value.unshift(saved)
    await __clock.frame(2, 300)
    const restored = list.childElementCount === 2 && !list.querySelector('[inert].glass-swipe-row') &&
      list.lastElementChild === third && list.firstElementChild.textContent.includes(saved.title)
    __clock.thaw()
    return { leaving, between, settled, restored }
  })
  assert.deepEqual(exit, { leaving: true, between: true, settled: true, restored: true })
  const variants = await check(async () => {
    __clock.freeze()
    const list = document.querySelector('.glass-swipe-list')
    const saved = messages.value.slice()
    const result = []
    for (const mode of ['slide', 'scale', 'fold', 'liquid']) {
      exitAnimation.value = mode
      await Promise.resolve()
      const row = list.firstElementChild
      const target = row.getBoundingClientRect().top
      const content = row.firstElementChild
      messages.value.shift()
      await Promise.resolve()
      await __clock.frame(2, 90)
      const canvas = row.querySelector(':scope > canvas')
      if (canvas) {
        const { width, height } = canvas
        const ctx = canvas.getContext('2d')
        const filled = () => ctx.getImageData(0, 0, width, height).data.filter((v, i) => i % 4 === 3 && v).length
        const early = filled()
        await __clock.frame(2, 115)
        const late = filled()
        if (late > 0 && late < early) result.push('liquid')
      } else {
        result.push(content.style.transform.split('(')[0])
      }
      await __clock.frame(2, 250)
      if (row.isConnected || Math.abs(list.firstElementChild.getBoundingClientRect().top - target) > 0.5) return []
      messages.value = saved.slice()
      await Promise.resolve()
    }
    __clock.thaw()
    return result
  })
  assert.deepEqual(variants, ['translateX', 'scale', 'perspective', 'liquid'])
  await tab.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  assert.equal(await check(async () => {
    messages.value = []
    await Promise.resolve()
    return document.querySelector('.glass-swipe-list').childElementCount
  }), 0)
  console.log('Five swipe exits, focus, gap closure, reinsertion and reduced motion OK')
  await checkInteractions(browser, url)
} finally {
  await browser?.close()
  await server?.close()
  rmSync(outDir, { recursive: true, force: true })
}
