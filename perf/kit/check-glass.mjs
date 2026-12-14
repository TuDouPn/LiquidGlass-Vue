// Isolated production fixture. The website and the published package do not import it.
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import vue from '@vitejs/plugin-vue'
import tailwind from '@tailwindcss/vite'
import { build, preview } from 'vite'
import { PHONE, launch, openTab, sleep } from '../lib/cdp.mjs'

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
} finally {
  await browser?.close()
  await server?.close()
  rmSync(outDir, { recursive: true, force: true })
}
