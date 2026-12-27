// Rehearse the same page via Chrome DevTools. This writes explicitly emulated results.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { serve } from './serve.mjs'

const { values } = parseArgs({ options: {
  dist: { type: 'string', default: 'dist' }, out: { type: 'string', default: 'perf/out/p14-device/check' },
  inputs: { type: 'string', default: 'touch,mouse' },
} })
const { launch, openTab, PHONE, sleep } = await import(pathToFileURL(resolve('perf/lib/cdp.mjs')).href)
const out = resolve(values.out)
mkdirSync(out, { recursive: true })
const inputs = values.inputs.split(',')
if (inputs.some(i => !['touch', 'mouse'].includes(i))) throw Error('Expected --inputs touch,mouse')
const local = await serve({ dist: values.dist, port: 0 })
let browser
const summary = []
try {
  browser = await launch()
  for (const input of inputs) {
    const touch = input === 'touch'
    const mode = 'cdp-' + input
    const tab = await openTab(browser, { phone: touch ? { ...PHONE, dpr: 2 } : { width: 1366, height: 900, dpr: 1, mobile: false } })
    const log = [], steps = [], sent = new Set()
    const tap = async (x, y) => {
      if (touch) await tab.touch('touchStart', x, y)
      else { await tab.mouse('mouseMoved', x, y); await tab.mouse('mousePressed', x, y) }
      await sleep(65)
      if (touch) await tab.touch('touchEnd')
      else await tab.mouse('mouseReleased', x, y)
    }
    const move = async (x1, y1, x2, y2, n = 22) => {
      if (touch) await tab.touch('touchStart', x1, y1)
      else { await tab.mouse('mouseMoved', x1, y1); await tab.mouse('mousePressed', x1, y1) }
      for (let i = 1; i <= n; i++) {
        const x = x1 + (x2 - x1) * i / n, y = y1 + (y2 - y1) * i / n
        if (touch) await tab.touch('touchMove', x, y)
        else await tab.mouse('mouseMoved', x, y)
        await sleep(22)
      }
      if (touch) await tab.touch('touchEnd')
      else await tab.mouse('mouseReleased', x2, y2)
    }
    const row = { mode, ok: false, steps, log }
    summary.push(row)
    tab.on('Runtime.exceptionThrown', e => log.push(e.exceptionDetails.exception?.description ?? e.exceptionDetails.text))
    tab.on('Runtime.consoleAPICalled', e => {
      if (e.type === 'error') log.push(e.args.map(a => a.value ?? a.description).join(' ').slice(0, 240))
    })
    const state = () => tab.evaluate('__lgDevice.state()')
    try {
      await tab.goto(local.base + '/components/button?probe=' + mode)
      await tab.waitFor('!!window.__lgDevice', 12000)
      const end = Date.now() + 165000
      let last, attempts = 0
      do {
        const s = await state()
        if (s.step !== last) {
          last = s.step
          steps.push(last)
          console.log(mode, last, s.prompt)
          attempts = 0
        }
        if (s.step === 'done') break
        if (s.step === 'away' || s.step === 'return') {
          if (++attempts > 6) throw Error('Scroll did not reach the expected checkpoint')
          const down = s.step === 'away'
          const { width, height } = s.viewport
          const x = width * 0.12
          if (touch) await move(x, height * (down ? 0.73 : 0.2), x, height * (down ? 0.2 : 0.73), 24)
          else await tab.send('Input.dispatchMouseEvent', {
            type: 'mouseWheel', x: width * 0.5, y: height * 0.56, deltaX: 0, deltaY: down ? height : -height,
          })
          await sleep(350)
        } else if (s.target && !sent.has(s.step)) {
          await sleep(280)
          const current = await state()
          if (current.step !== s.step || !current.target) continue
          sent.add(s.step)
          const { x, y, width } = current.target
          if (s.step === 'higher' || s.step === 'lower') {
            await move(x + width * (current.slider / 100 - 0.5), y, x + width * (s.step === 'higher' ? 0.35 : -0.32), y)
          } else await tap(x, y)
        } else await sleep(110)
      } while (Date.now() < end)
      const result = await tab.evaluate('__lgDevice.report')
      row.ok = !log.length && result.status === 'passed' && result.automated && result.mode === mode &&
        result.classification === 'desktop-CDP-emulation' && result.buildIndexSha256 === local.hash &&
        result.steps.filter(step => step.events?.length).length === 8 &&
        result.steps.filter(step => step.moveToCopy?.count > 0).length === 2
      if (!row.ok) row.failures = result.errors
    } catch (e) { row.error = String(e.stack ?? e) }
    finally {
      const result = await tab.evaluate('window.__lgDevice?.report').catch(() => null)
      writeFileSync(join(out, mode + '.json'), JSON.stringify(result ?? null, null, 2) + '\n')
      const shot = await tab.send('Page.captureScreenshot', { format: 'png' }).catch(() => null)
      if (shot) writeFileSync(join(out, mode + '.png'), Buffer.from(shot.data, 'base64'))
      await tab.close()
      writeFileSync(join(out, 'summary.json'), JSON.stringify(summary, null, 2) + '\n')
    }
    console.log(mode, row.ok ? 'OK' : 'FAILED', row.error ?? row.failures ?? '')
  }
} finally {
  await browser?.close()
  await local.close()
}
if (!summary.every(r => r.ok)) process.exitCode = 1
