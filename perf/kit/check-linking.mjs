// Delay completion signals, not the GPU. Real WebGL still compiles and draws.
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { launch, openTab } from '../lib/cdp.mjs'

function mount(race) {
  const proto = WebGL2RenderingContext.prototype
  const { getProgramParameter, getExtension, linkProgram } = proto
  const complete = new WeakSet()
  const ids = new WeakMap()
  const state = window.test = { held: true, polls: 0, early: 0, clicks: 0, paints: 0, links: 0, lost: 0 }
  proto.getExtension = function (name) {
    const ext = getExtension.call(this, name)
    return name === 'KHR_parallel_shader_compile' ? ext ?? { COMPLETION_STATUS_KHR: 0x91b1 } : ext
  }
  proto.linkProgram = function (program) {
    ids.set(program, ++state.links)
    return linkProgram.call(this, program)
  }
  proto.getProgramParameter = function (program, key) {
    if (key === 0x91b1) {
      state.polls++
      if (state.held && state.release !== ids.get(program)) return false
      if (getExtension.call(this, 'KHR_parallel_shader_compile') && !getProgramParameter.call(this, program, key)) return false
      complete.add(program)
      return true
    }
    if (key === this.LINK_STATUS) {
      if (!complete.has(program)) state.early++
      if (state.fail === ids.get(program)) {
        state.failed = true
        return false
      }
    }
    return getProgramParameter.call(this, program, key)
  }
  const use = proto.useProgram
  proto.useProgram = function (program) {
    if (program && !complete.has(program)) state.early++
    if (program) state.used = ids.get(program)
    return use.call(this, program)
  }
  const engine = glass.getGlassEngine()
  if (race) engine.prepare() // FACE | TAB can also draw the plain FACE below.
  const host = document.body.appendChild(document.createElement('button'))
  host.onclick = () => state.clicks++
  const canvas = host.appendChild(document.createElement('canvas'))
  canvas.width = canvas.height = 12
  const ctx = canvas.getContext('2d')
  state.snapshot = () => [canvas.width, canvas.height, ...ctx.getImageData(10, 10, 1, 1).data]
  const view = {
    canvas, ctx, visible: true, dirty: true, step: () => false,
    drawn: () => state.paints++, lost: () => state.lost++,
    lens: () => ({
      left: 0, top: 0, width: state.changed ? 180 : 120, height: 48, cx: 60, cy: 24,
      hx: 56, hy: 20, unit: 1, bodyX: 0, radius: 16, bevel: 12, strength: 1,
      shadow: 0, shadowSoftness: 1, shadowOffset: 1, screenX: 60, screenY: 24,
      edgeClear: 0, surface: [1, 1, 1], color: [0.1, 0.5, 0.8],
      frame: state.changed ? { body: 1, shine: 1, sheen: 1, hairline: 1, hairlineCap: 1 } : undefined,
    }),
  }
  state.resize = () => {
    state.held = state.changed = view.dirty = true
    engine.wake()
  }
  state.remove = () => engine.remove(view)
  engine.add(view)
}

const bundle = await build({ entryPoints: ['src/components/upstream/engine.ts'], bundle: true, write: false, globalName: 'glass' })
const browser = await launch()
try {
  const tab = await openTab(browser, { phone: null })
  const { evaluate, waitFor } = tab
  const errors = []
  tab.on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.text))
  tab.on('Runtime.consoleAPICalled', e => { if (e.type === 'error') errors.push(e.args[0].value) })
  await tab.goto('about:blank')
  await evaluate(bundle.outputFiles[0].text + '\n;(' + mount + ')()')
  await waitFor('test.polls >= 3', 5000)
  await evaluate("document.querySelector('button').click()")
  assert.deepEqual(await evaluate('[test.clicks, test.paints, test.early, test.lost]'), [1, 0, 0, 0])
  await evaluate('test.held = false')
  await waitFor('test.paints > 0', 6000)
  const old = await evaluate('test.snapshot()')
  assert.equal(old[0], 120)
  assert.ok(old.at(-1) > 0)
  await evaluate('test.polls = 0; test.resize()')
  await waitFor('test.polls >= 3', 5000)
  assert.deepEqual(await evaluate('test.snapshot()'), old)
  await evaluate('test.held = false')
  await waitFor('test.snapshot()[0] === 180', 6000)
  assert.deepEqual(await evaluate('[test.early, test.lost]'), [0, 0])
  await evaluate('test.remove()')
  await tab.close()

  for (const release of [1, 2, 0, 'fallback']) {
    const probe = await openTab(browser, { phone: null })
    probe.on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.text))
    await probe.goto('about:blank')
    await probe.evaluate(bundle.outputFiles[0].text + '\n;(' + mount + ')(true)')
    await probe.waitFor('test.polls >= 4', 5000)
    assert.equal(await probe.evaluate('test.links'), 2, 'Do not wait behind a pending larger variant')
    if (release) {
      if (release === 'fallback') {
        await probe.evaluate('test.release=test.fail=1')
        await probe.waitFor('test.failed', 5000)
        await probe.evaluate('test.release=2')
      } else await probe.evaluate('test.release=' + release)
      await probe.waitFor('test.paints > 0', 5000)
      assert.equal(await probe.evaluate('test.used'), release === 'fallback' ? 2 : release)
    } else {
      await probe.evaluate('test.remove(); test.held=false')
      await probe.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')
      assert.equal(await probe.evaluate('test.paints'), 0)
    }
    assert.deepEqual(await probe.evaluate('[test.early, test.lost]'), [0, 0])
    await probe.close()
  }
  assert.deepEqual(errors, [])
  console.log('Delayed mount and material change retained the last frame, with no early link status reads.')
} finally { await browser.close() }
