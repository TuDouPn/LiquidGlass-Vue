// node perf/kit/catalog-memory.mjs http://127.0.0.1:5221 [--direct] [--large]
// Chrome's GPU-process allocator in an isolated browser. Samples are not tab VRAM or GPU load.
import assert from 'node:assert/strict'
import { DESKTOP, launch, openTab, sleep } from '../lib/cdp.mjs'

const url = new URL(process.argv[2])
const direct = process.argv.includes('--direct')
const large = process.argv.includes('--large')
const viewport = large ? { ...DESKTOP, width: 2560, height: 1300 } : DESKTOP
const browser = await launch()
try {
  const tab = await openTab(browser, { phone: viewport })
  await tab.send('Network.setBlockedURLs', { urls: ['*v.akalan.dev*', '*api.github.com*', '*api.open-meteo.com*'] })
  const samples = []
  const dumps = []
  const gpu = new Set()
  const complete = new Promise(resolve => {
    browser.on(({ method, params }) => {
      if (method === 'Tracing.tracingComplete') resolve(params)
      if (method !== 'Tracing.dataCollected') return
      for (const event of params.value) {
        if (event.name === 'process_name' && event.args.name === 'GPU Process') gpu.add(event.pid)
        const size = event.args?.dumps?.allocators?.gpu?.attrs.size
        if (event.ph === 'v' && size?.units === 'bytes') {
          dumps.push({ pid: event.pid, ts: event.ts, mib: Math.round(parseInt(size.value, 16) / 1048576) })
        }
      }
    })
  })
  await browser.send('Tracing.start', {
    transferMode: 'ReportEvents',
    traceConfig: {
      includedCategories: ['disabled-by-default-memory-infra'], excludedCategories: ['*'],
      recordMode: 'recordUntilFull', traceBufferSizeInKb: 131072, memoryDumpConfig: { triggers: [] },
    },
  })
  const sample = async phase => {
    const state = await tab.evaluate(`({
      canvases: document.querySelectorAll('canvas').length,
      sweep: !!document.querySelector('[data-sweep-band]'),
      y: Math.round(scrollY)
    })`)
    const { success } = await browser.send('Tracing.requestMemoryDump', { levelOfDetail: 'light' })
    assert.ok(success, phase)
    samples.push({ phase, ...state })
  }

  await tab.goto(new URL(direct ? '/components' : '/', url).href)
  if (direct) await sleep(3500)
  else {
    const slider = "document.querySelector('.hero-entrance [role=slider]')"
    await tab.waitFor(slider, 6000)
    await sleep(5000)
    await sample('home')
    const { x, y, width, height } = await tab.evaluate(slider + '.getBoundingClientRect().toJSON()')
    const drag = (type, at) => tab.mouse(type, x + width * at, y + height / 2)
    await drag('mousePressed', 0.1)
    for (let i = 1; i <= 25; i++) {
      await sleep(22)
      await drag('mouseMoved', 0.1 + 0.83 * i / 25)
      if (i === 13) await sample('pull')
    }
    await drag('mouseReleased', 0.93)
    await tab.waitFor("location.pathname === '/components'", 5000)
    await sample('ready')
    await sleep(460)
    await sample('wave')
    assert.ok(samples.at(-1).sweep, 'Sweep was not active')
    await tab.waitFor("!document.querySelector('[data-sweep-band]')", 8000)
    await sleep(600)
    await sample('after')
  }
  await tab.waitFor("document.querySelector('.component-catalog')", 5000)
  await sleep(3200)
  await sample('idle')
  const bottom = await tab.evaluate('document.documentElement.scrollHeight - innerHeight')
  assert.ok(bottom > 0)
  // Pause to mount demos on the first pass, then sample in motion on the return visit.
  for (const fraction of [0.2, 0.4, 0.6, 0.8, 1, 0.8, 0.6, 0.4, 0.2, 0]) {
    await tab.evaluate('scrollTo(0,' + Math.round(bottom * fraction) + ')')
    await sleep(320)
    if (fraction === 1) await sample('bottom1')
  }
  await sample('top1')
  assert.ok(samples.at(-2).y >= bottom - 2 && samples.at(-1).y === 0, 'Incomplete scroll')
  const scroll = async (target, phase) => {
    const deltaY = Math.ceil(bottom / 30) * (target ? 1 : -1)
    for (let step = 1; step <= 30; step++) {
      await tab.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 12, y: 450, deltaX: 0, deltaY })
      await sleep(large ? 12 : 22)
      if (step === 15 && phase) {
        await sample(phase)
        assert.ok(samples.at(-1).y > 0 && samples.at(-1).y < bottom, 'Missed wheel scroll')
      }
    }
    await tab.waitFor(`Math.abs(scrollY - ${target}) < 2`, 3000)
    await sleep(large ? 60 : 320)
    if (!large) await sample(target ? 'bottom2' : 'top2')
  }
  if (large) {
    for (let round = 1; round <= 8; round++) {
      // Limit tracing overhead and stay within the trace buffer.
      const capture = [1, 3, 6, 8].includes(round)
      await scroll(bottom, capture && 'down' + round)
      await scroll(0, capture && 'up' + round)
    }
    await sample('stop')
  } else {
    await scroll(bottom, 'down')
    await scroll(0, 'up')
  }
  await sleep(4000)
  await sample('rest')
  if (large) {
    await sleep(6000)
    await sample('rest10')
  }
  await browser.send('Tracing.end')
  assert.ok(!(await complete).dataLossOccurred)
  // Chrome may renumber dump IDs in the trace. With periodic dumps disabled we expect exactly one per request.
  assert.equal(gpu.size, 1, 'Expected one GPU process')
  const values = dumps.filter(dump => gpu.has(dump.pid)).sort((a, b) => a.ts - b.ts)
  assert.equal(values.length, samples.length, 'Missing or unexpected GPU dumps')
  console.log('phase,gpuMiB,canvases,sweep,scrollY')
  samples.forEach(({ phase, canvases, sweep, y }, i) => console.log([phase, values[i].mib, canvases, sweep, y].join(',')))
} finally {
  await browser.close()
}
