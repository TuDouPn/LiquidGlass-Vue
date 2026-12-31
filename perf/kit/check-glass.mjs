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

async function checkDialogMessages(browser, url) {
  const tab = await openTab(browser, { phone: { ...PHONE, width: 780, height: 393, dpr: 2 } })
  for (const alert of [true, false]) {
    const message = 'Changes will apply to all devices. Check your backups before continuing. '.repeat(16)
    await tab.goto(url + '?triggers&message=' + encodeURIComponent(message) + (alert ? '&alert' : ''))
    const pane = `document.querySelector('[role=${alert ? 'alertdialog' : 'dialog'}]')`
    await tab.waitFor(`${pane}?.getAnimations().length === 0`)
    const actions = await tab.evaluate(`[...${pane}.querySelectorAll('button')].map(button => {
      const r = button.getBoundingClientRect()
      return [r.left + r.width / 2, r.top + r.height / 2, r.bottom]
    })`)
    assert.equal(actions.length, 2)
    assert.ok(actions.every(([, , bottom]) => bottom <= 393), 'Dialog actions outside the viewport: ' + JSON.stringify(actions))
    await tab.touch('touchStart', 390, 220)
    await tab.touch('touchMove', 390, 100)
    await tab.touch('touchEnd')
    await tab.waitFor(`${pane}.querySelector('p').getBoundingClientRect().top < ${pane}.getBoundingClientRect().top`, 1500)
    const [x, y] = actions[1]
    await tab.touch('touchStart', x, y)
    await tab.touch('touchEnd')
    await tab.waitFor('!' + pane, 2000)
  }
  await tab.close()
  console.log('Long dialog and alert descriptions scroll without moving the actions OK')
}

async function checkSurfaces(tab, url) {
  const { evaluate, waitFor, touch, send } = tab
  await tab.goto(url + '?surfaces')
  await waitFor("document.querySelector('#panel[data-glass-ready]')")
  const read = "['panel','dark-card','local','group','default-card','behind','custom'].map(glassOf)"
  await waitFor(read + '.every(Boolean)')
  assert.deepEqual(await evaluate(read), ['hybrid', 'liquid', 'frosted', 'tinted', 'liquid', 'liquid', 'liquid'])
  for (const surface of ['frosted', 'liquid', 'hybrid']) {
    await evaluate(`sample.surface = '${surface}'`)
    const dark = surface === 'hybrid' ? 'liquid' : surface
    await waitFor(`glassOf('panel') === '${surface}' && glassOf('dark-card') === '${dark}'`, 2500)
    assert.deepEqual(await evaluate(read), [surface, dark, 'frosted', 'tinted', 'liquid', 'liquid', 'liquid'])
  }
  console.log('Surface defaults, dynamic inheritance, overrides, dark cards and colored groups OK')
  // Three native clicks, including one while pending and one after success.
  const press = "document.querySelector('form button').click()"
  await evaluate(press)
  await evaluate(press)
  await evaluate('complete()')
  await waitFor("document.querySelector('form button').dataset.state === 'success'")
  await evaluate(press)
  assert.deepEqual(await evaluate('[sample.calls, sample.submits]'), [1, 1])

  const [x, y] = await evaluate(`(() => {
    const r = document.querySelector('[role=switch]').getBoundingClientRect()
    return [r.left + r.width / 2, r.top + r.height / 2]
  })()`)
  await touch('touchStart', x - 15, y)
  await touch('touchMove', x + 15, y)
  await evaluate('sample.disabled = true')
  await waitFor("document.querySelector('[role=switch]').disabled")
  await touch('touchEnd', x + 15, y)
  assert.equal(await evaluate('sample.checked'), false)
  await evaluate('sample.disabled = false')
  await evaluate("document.querySelector('[role=switch]').focus()")
  for (const type of ['rawKeyDown', 'keyUp']) {
    await send('Input.dispatchKeyEvent', { type, key: ' ', code: 'Space', windowsVirtualKeyCode: 32 })
  }
  await waitFor('sample.checked', 1500)

  // Check actual visibility during entry, before the glass reaches its full size.
  // Keyboard opening intentionally skips the animation, so use a real tap.
  const trigger = await evaluate(`(() => {
    const r = document.querySelector('[role=combobox]').getBoundingClientRect()
    return [r.left + r.width / 2, r.top + r.height / 2]
  })()`)
  await touch('touchStart', ...trigger)
  await touch('touchEnd', ...trigger)
  const reveal = await evaluate(`(async () => {
    const start = performance.now()
    let sampled = false
    while (performance.now() - start < 3500) {
      await new Promise(requestAnimationFrame)
      const panel = document.querySelector('[data-glass-popup]')
      const groups = panel?.querySelectorAll('[role=group]')
      if (groups?.length !== 2) continue
      const opacity = node => {
        let value = 1
        for (; node && node !== panel; node = node.parentElement) value *= Number(getComputedStyle(node).opacity)
        return value
      }
      for (const group of groups) {
        const heading = opacity(group.querySelector('[data-slot=select-group-label]'))
        const option = opacity(group.querySelector('[role=option]'))
        if (!option) sampled = true
        if (heading > option + 0.001) return 'heading appeared before its first option'
      }
      if (opacity(groups[1].querySelector('[role=option]')) === 1) {
        if (!sampled) return 'missed the start of the reveal'
        return opacity(groups[1].querySelector('[data-slot=select-group-label]')) > 0
      }
    }
    return 'grouped select did not finish opening'
  })()`)
  assert.equal(reveal, true)
  for (const [text, expected] of [['missing', 'Nothing found'], ['afe', 'First\nCafé'], ['Second', 'Second\nB']]) {
    await evaluate("document.querySelector('[data-glass-popup] input').select()")
    await send('Input.insertText', { text })
    await waitFor(`document.querySelector('[data-glass-popup]').innerText.trim() === ${JSON.stringify(expected)}`, 2500)
    if (text === 'afe') {
      await waitFor(`document.querySelector('[role=option] .opacity-60')?.textContent === 'C'`, 1500)
      assert.equal(await evaluate(`(async () => {
        const before = window.panelView
        sample.surface = 'liquid'
        await new Promise(requestAnimationFrame)
        return !!before && before === window.panelView && document.querySelector('[data-glass-popup] input')?.value === 'afe'
      })()`), true, 'switching surfaces recreated the open Select')
    }
  }
  await evaluate("Array.from(document.querySelectorAll('[role=option]')).find(el => el.getClientRects().length && el.textContent.trim() === 'B').click()")
  await waitFor("sample.value === 'b'", 1800)
  await evaluate("document.querySelector('dialog').showModal()")
  await waitFor("neighbors('left').includes('right')")
  assert.deepEqual(await evaluate("[neighbors('left'), neighbors('right'), neighbors('behind')]"), [['right'], ['left'], []])
  console.log('Form submissions, interrupted switch, grouped search and dialog button isolation OK')
}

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
  await checkDialogMessages(browser, url)
  await checkSurfaces(tab, url)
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
  // Hybrid glass reserves room for frost at rest. Its painted silhouette
  // stretches inside that space without necessarily resizing the canvas.
  const paintedWidth = `(() => {
    const canvas = document.querySelector('button canvas')
    const { width, height } = canvas
    const data = canvas.getContext('2d').getImageData(0, 0, width, height).data
    let left = width, right = -1
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] <= 128) continue
      const x = (i >> 2) % width
      left = Math.min(left, x)
      right = Math.max(right, x)
    }
    return right - left + 1
  })()`
  const start = await tab.evaluate(paintedWidth)
  assert.ok(start > 0)
  await tab.touch('touchStart', x, y)
  await sleep(350)
  await tab.touch('touchMove', x + 110, y)
  await tab.waitFor(`${paintedWidth} > ${start}`, 3000)
  await tab.touch('touchEnd', x + 110, y)
  await tab.waitFor(`${paintedWidth} === ${start}`, 3000)
  console.log('Painted button stretches and settles OK')
  // Instrument only the gather field, not other components sharing the renderer.
  const uploads = await check(async () => {
    // Isolate the warming target from the other demo canvases.
    const keep = document.querySelector('#app')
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
      for (const change of ['none', 'text', 'same-task', 'canvas', 'video']) {
        const media = ['canvas', 'video'].includes(change) ? document.createElement(change) : null
        if (media) document.body.append(media)
        const stop = window.warmLean(point, options, () => {})
        const before = count
        if (change === 'text' || change === 'same-task') document.querySelector('#mark').textContent = change
        if (change !== 'same-task') await Promise.resolve()
        const lean = window.leanPage(point, options)
        results.push({ active: !!lean, extra: count - before })
        lean?.end()
        stop()
        media?.remove()
      }
    } finally {
      proto.texSubImage2D = upload
    }
    return results
  })
  assert.deepEqual(uploads, [0, 1, 1, 1, 1].map(extra => ({ active: true, extra })))
  console.log('First pull reuses only a static texture, including same-task invalidation')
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
        // A second turn reuses the renderer after the canvas was detached.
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
  // Hybrid casts a lighter shadow. Require actual shading beyond the track
  // and a gradual fade back to the white background, regardless of material.
  assert.ok(shadow[0] < shadow.at(-1) && shadow[Math.round(2 * scale)] < shadow.at(-1) && shadow.at(-1) >= 253 &&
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
