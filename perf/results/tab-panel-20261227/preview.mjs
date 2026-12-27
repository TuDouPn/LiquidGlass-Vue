// Count calls to the fixture's panel slot outside the timed runs. Serve the
// first and final candidates (not the v-show control) on 5221 and 5222.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { launch, openTab, PHONE } from '../../lib/cdp.mjs'

const browser = await launch()
const results = []
try {
  for (const port of [5221, 5222]) {
    const url = 'http://127.0.0.1:' + port + '/components/tab-bar'
    const html = await (await fetch(url)).text()
    const script = new URL(html.match(/src="([^"]+\.js)"/)[1], url)
    const js = await (await fetch(script)).text()
    const slot = js.match(/\.default=\(\)=>(\w+\.items\.map)/)[0]
    const { touch, send, evaluate, goto, waitFor, close } = await openTab(browser, {
      phone: { ...PHONE, dpr: 2 }, inject: ['window.calls=0'],
      patch: [{file: script.pathname, replace: [[slot, slot.replace('=>', '=>(++window.calls)&&')]]}],
    })
    await goto(url)
    await waitFor('window.calls > 0 && document.querySelector("[data-glass-ready]")')
    const points = await evaluate(`[...document.querySelectorAll('[role=tab]')].map(el => {
      const r=el.getBoundingClientRect();return [r.left+r.width/2, r.top+r.height/2]
    })`)
    const start = await evaluate('window.calls')
    const counts = []
    for (const [index, dest] of [1, 2, 3, 2, 0].entries()) {
      await touch(index ? 'touchMove' : 'touchStart', ...points[dest])
      await waitFor(`document.querySelectorAll('[role=tab]')[${dest}].hasAttribute('data-active')`)
      assert.equal(await evaluate('document.querySelector("[role=tabpanel]:not([hidden])").dataset.page'), 'week')
      counts.push(await evaluate('window.calls') - start)
    }
    await send('Input.dispatchTouchEvent', {type:'touchCancel',touchPoints:[]})
    await waitFor('!document.querySelector("[data-glass-preview]")')
    assert.deepEqual(await evaluate('window.tabStats.changes'), [])
    results.push({ script:script.pathname, counts, afterCancel:await evaluate('window.calls') - start })
    await close()
  }
} finally { await browser.close() }
console.log(results)
writeFileSync(new URL('preview.json',import.meta.url),JSON.stringify(results,null,2)+'\n')
