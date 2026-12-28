// Inject a failure into the first view while another one shares its frame.
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { launch, openTab } from '../lib/cdp.mjs'

async function exercise() {
  const engine = glass.getGlassEngine()
  if (!engine) throw Error('WebGL2 required')
  const raf = () => new Promise(resolve => requestAnimationFrame(resolve))
  const results = []
  for (const kind of ['lens', 'button', 'step']) {
    let fail = false
    const make = first => {
      const canvas = document.createElement('canvas')
      document.body.appendChild(document.createElement('div')).appendChild(canvas)
      const ctx = canvas.getContext('2d')
      const check = stage => {
        if (first && fail && stage === (kind === 'button' ? 'lens' : kind)) throw Error('test ' + kind)
      }
      return {
        canvas, ctx, visible: true, dirty: true, button: kind === 'button',
        step() { check('step'); return false },
        lens() { check('lens'); return null },
        lost() { throw Error('unexpected context loss') },
      }
    }
    const a = make(true), b = make(false)
    engine.add(a)
    engine.add(b)
    await raf()
    for (fail of [true, true, false]) {
      for (const v of [a, b]) {
        v.ctx.fillRect(0, 0, 1, 1)
        v.dirty = true
      }
      engine.wake()
      await raf()
      // A successful null lens clears the canvas. A failed view must keep its pixel.
      results.push([a, b].map(v => v.ctx.getImageData(0, 0, 1, 1).data[3]))
    }
    for (const v of [a, b]) {
      engine.remove(v)
      v.canvas.parentElement.remove()
    }
  }
  return results
}
const bundle = await build({ entryPoints: ['src/components/upstream/engine.ts'], bundle: true, write: false, globalName: 'glass' })
const browser = await launch()
try {
  const tab = await openTab(browser, { phone: null })
  const errors = [], messages = []
  tab.on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.text))
  tab.on('Runtime.consoleAPICalled', e => { if (e.type === 'error') messages.push(e.args[0].value) })
  await tab.goto('about:blank')
  const result = await tab.evaluate(bundle.outputFiles[0].text + '\n;(' + exercise + ')()')
  assert.deepEqual(errors, [])
  assert.deepEqual(result, Array.from({ length: 3 }, () => [[255, 0], [255, 0], [0, 0]]).flat())
  assert.deepEqual(messages, Array(3).fill('[liquid-glass] Could not draw a glass view'))
  console.log('Lens, grouped button and step failures isolated. Recovery and log counts OK.')
} finally { await browser.close() }
