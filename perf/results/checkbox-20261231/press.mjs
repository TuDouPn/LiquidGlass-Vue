// Target-specific diagnostic, run separately from perf:ab.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { openTab, PHONE, launch, sleep } from '../../lib/cdp.mjs'
import { centre, pageOf, perform } from '../../kit/pages.mjs'
import { compare } from '../../kit/stats.mjs'
import { PROBE } from '../../kit/measure.mjs'

function observe() {
  const box = document.querySelector('.docs-primary [role=checkbox]')
  const canvas = box.querySelector('canvas')
  const ctx = canvas.getContext('2d')
  const draw = ctx.drawImage
  const presses = []
  window.addEventListener('pointerdown', e => {
    if (box.contains(e.target)) presses.push({ start: e.timeStamp, received: performance.now(), checked: box.ariaChecked })
  }, true)
  ctx.drawImage = function (...args) {
    const result = draw.apply(this, args)
    const press = presses.at(-1)
    if (press && !press.copy) press.copy = performance.now()
    return result
  }
  window.addEventListener('pointerup', () => {
    const press = presses.at(-1)
    press.released = performance.now()
    press.onRelease = box.ariaChecked
  }, true)
  window.readCheck = () => ({
    presses, checked: box.ariaChecked, connected: canvas.isConnected,
    painted: canvas.width > 0 && !box.querySelector('span[aria-hidden]'),
  })
}

const [a, b, out] = process.argv.slice(2)
const page = pageOf('checkbox')
const rows = []
for (let i = 0; i < 4; i++) {
  for (const url of i % 2 ? [b,a] : [a,b]) {
    const browser = await launch()
    try {
      const tab = await openTab(browser, { phone: { ...PHONE, dpr: 2 }, inject: [PROBE] })
      const { send, evaluate, waitFor } = tab
      const errors = []
      tab.on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.text))
      tab.on('Runtime.consoleAPICalled', e => { if (e.type === 'error') errors.push(e.args[0].value) })
      await send('Network.setBlockedURLs', { urls: ['*v.akalan.dev*', '*api.github.com*', '*api.open-meteo.com*'] })
      await tab.throttle(6)
      await tab.goto(url + page.path)
      await waitFor('document.fonts.status === "loaded"')
      await sleep(page.settle)
      await centre(tab)
      await sleep(900)
      await evaluate('(' + observe + ')()')
      await perform(tab, { ...page, steps: page.steps.slice(0, 2) })
      assert.equal(await evaluate('readCheck().checked'), 'false')
      await perform(tab, { ...page, steps: page.steps.slice(2) })
      await waitFor('readCheck().checked === "true"')
      const state = await evaluate('readCheck()')
      assert.ok(state.connected && state.painted)
      assert.deepEqual(state.presses.map(p => [p.checked, p.onRelease]), [['true','true'], ['false','false']])
      assert.ok(state.presses.every(p => p.copy >= p.received && p.received >= p.start))
      const menu = await evaluate(`(async () => {
        const count = () => document.querySelectorAll('#docs-nav-links a').length
        const before = count()
        const start = performance.now()
        document.querySelector('.docs-nav-toggle').click()
        await Promise.resolve()
        const visible = document.querySelector('#docs-nav-links').clientHeight > 0
        return { before, visible, after: count(), layout: performance.now() - start }
      })()`)
      assert.ok(menu.visible && menu.after > 30)
      assert.deepEqual(await evaluate('__kit.glErrors()'), [])
      assert.deepEqual(errors, [])
      const { start, received, copy } = state.presses[0]
      const measures = { dispatch: received - start, processing: copy - received, toCopy: copy - start, menuLayout: menu.layout }
      rows.push({ url, round: i+1, state, menu, measures })
      console.log(i+1, url, measures)
    } finally { await browser.close() }
  }
}
const samples = url => rows.filter(r => r.url === url).map(r => r.measures)
const result = compare(samples(a), samples(b))
console.table(result)
writeFileSync(out, JSON.stringify({a, b, rows, result}, null, 2) + '\n')
