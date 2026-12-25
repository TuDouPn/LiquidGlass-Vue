// Steady homepage, first scroll, repeated scroll and isolated slider.
// node perf/kit/steady.mjs <baseline URL> <candidate URL> mobile|desktop [rounds]
import assert from 'node:assert/strict'
import { launch, openTab, PHONE, DESKTOP, sleep } from '../lib/cdp.mjs'
import { PROBE } from './measure.mjs'
import { centre, perform, pageOf } from './pages.mjs'
import { compare, round, quantile } from './stats.mjs'

const [a, b, mode, rounds = '4'] = process.argv.slice(2)
assert.ok(a && b && ['mobile', 'desktop'].includes(mode) && Number.isInteger(+rounds) && +rounds > 0)
const mobile = mode === 'mobile'
const phone = mobile ? { ...PHONE, dpr: 2 } : DESKTOP

function summarize({ n, px, frames, ms, t0, t1 }) {
  const dt = frames.map(f => f.gap)
  assert.ok(dt.length >= 5 && dt.every(x => x > 0))
  const perSecond = value => round((value || 0) * 1000 / (t1 - t0))
  const uploads = obj => (obj['gl.texImage2D'] || 0) + (obj['gl.texSubImage2D'] || 0)
  return {
    gapMean: round(dt.reduce((sum, v) => sum + v, 0) / dt.length, 3),
    gap95: round(quantile(dt, .95)), gapMax: round(Math.max(...dt)),
    slowPerSec: perSecond(dt.filter(t => t > 25).length),
    rafMsPerSec: perSecond(ms['script.raf']), links: n['gl.linkProgram'] || 0,
    drawsPerSec: perSecond(n['gl.drawArrays']), mipmapsPerSec: perSecond(n['gl.generateMipmap']),
    uploadsPerSec: perSecond(uploads(n)), uploadMPPerSec: perSecond(uploads(px) / 1e6),
    rectsPerSec: perSecond(n['layout.rect']), stylesPerSec: perSecond(n['layout.style']),
  }
}

async function visit(url) {
  const browser = await launch({ flags: ['--disable-extensions'] })
  const errors = []
  try {
    const tab = await openTab(browser, { phone, inject: [PROBE, "localStorage.setItem('liquidglass-vue-language','zh')"] })
    tab.on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.text))
    tab.on('Runtime.consoleAPICalled', e => {
      if (e.type === 'error' || /GL_INVALID|CONTEXT_LOST|failed to link/i.test(e.args[0]?.value)) errors.push(e.args[0]?.value)
    })
    const result = {}
    async function sample(name, action) {
      await tab.evaluate(`__kit.open('${name}', true)`)
      await action()
      const w = await tab.evaluate('(__kit.close(), __kit.wins.at(-1))')
      result[name] = summarize(w)
    }
    const scroll = async () => {
      await tab.send('Input.synthesizeScrollGesture', {
        x: 180, y: 625, yDistance: mobile ? -1060 : -1850,
        speed: mobile ? 850 : 1050, gestureSourceType: mobile ? 'touch' : 'mouse',
      })
      await sleep(120)
      assert.ok(await tab.evaluate(`Math.abs(scrollY - ${mobile ? 1060 : 1850}) < 30`))
    }
    await tab.goto(url)
    await tab.waitFor("document.querySelector('.scene-controls[data-glass-ready]') && document.querySelector('.scenery.moving') && !document.querySelector('.brand-curtain.is-active')")
    await tab.throttle()
    await sleep(1900)
    await sample('live', () => sleep(2000))
    await sample('first', scroll)
    await tab.waitFor("document.querySelector('.tiles .volume-card') && !document.querySelector('.scenery.moving')")
    await sleep(850)
    await sample('tiles', () => sleep(1500))
    await tab.evaluate("window.scrollTo({top:0,behavior:'instant'})")
    await tab.waitFor("scrollY === 0 && document.querySelector('.scenery.moving')")
    await sleep(1000)
    await sample('repeat', scroll)
    assert.deepEqual(await tab.evaluate('__kit.glErrors()'), [])
    if (mobile) {
      await tab.goto(url + '/components/slider')
      await tab.waitFor("document.querySelector('.docs-primary .demo-stage [role=slider]')")
      await centre(tab)
      await sleep(1400)
      const value = () => tab.evaluate("Number(document.querySelector('.docs-primary .demo-stage [role=slider]').value)")
      const start = await value()
      await sample('slider', async () => {
        await perform(tab, pageOf('slider'))
        await sleep(200)
      })
      assert.ok(await value() > start + 15)
      assert.deepEqual(await tab.evaluate('__kit.glErrors()'), [])
    }
    assert.deepEqual(errors, [])
    return result
  } finally {
    await browser.close()
  }
}

const samples = { a: [], b: [] }
for (let i = 0; i < +rounds; ++i) {
  for (const side of i % 2 ? 'ba' : 'ab') {
    const measures = await visit(side === 'a' ? a : b)
    samples[side].push(measures)
    console.log(JSON.stringify({ mode, round: i + 1, side, measures }))
  }
}
for (const name of Object.keys(samples.a[0])) {
  const series = side => samples[side].map(row => row[name])
  console.log(JSON.stringify({ name, comparison: compare(series('a'), series('b')) }))
}
