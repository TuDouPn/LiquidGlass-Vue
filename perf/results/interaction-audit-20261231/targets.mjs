// Visual evidence only. Run separately from perf:ab; output JSON to stdout.
import { launch, openTab, PHONE, sleep } from '../../lib/cdp.mjs'
import { pagesOf, perform, verifyPage, centre } from '../../kit/pages.mjs'
import { endStateExpression } from '../../kit/outcomes.mjs'

const url = process.argv[2]?.replace(/\/$/, '')
if (!/^http:\/\/127\.0\.0\.1:522[12]$/.test(url)) throw Error('Expected URL on 5221 or 5222')
const phone = { ...PHONE, dpr: 2, cpu: 6 }
const targets = {
  slider: '[data-slot=slider-track] canvas',
  switch: '[role=switch] canvas',
  checkbox: '[role=checkbox] canvas',
  radio: '[role=radio] canvas',
  'slide-to-confirm': '[data-glass-value] canvas',
  dialog: 'button canvas',
  search: '[data-glass-host]:has(input[role=combobox]) > canvas',
  carousel: '.glass-carousel-edge',
}
function install() {
  const gls = new Set(), sources = new WeakSet(), copies = new WeakMap()
  for (const proto of [HTMLCanvasElement.prototype, OffscreenCanvas.prototype]) {
    const get = proto.getContext
    proto.getContext = function (kind, ...args) {
      const ctx = get.call(this, kind, ...args)
      if (kind === 'webgl2' && ctx) {
        gls.add(ctx)
        sources.add(this)
      }
      return ctx
    }
  }
  const transfer = OffscreenCanvas.prototype.transferToImageBitmap
  OffscreenCanvas.prototype.transferToImageBitmap = function () {
    const result = transfer.call(this)
    if (sources.has(this)) sources.add(result)
    return result
  }
  for (const proto of [CanvasRenderingContext2D.prototype, OffscreenCanvasRenderingContext2D.prototype]) {
    const draw = proto.drawImage
    proto.drawImage = function (src, ...args) {
      const out = draw.call(this, src, ...args)
      // Carousel strips may pass through an intermediate 2D canvas.
      if (sources.has(src)) {
        sources.add(this.canvas)
        copies.set(this.canvas, (copies.get(this.canvas) || 0) + 1)
      }
      return out
    }
  }
  window.glReport = () => ({
    contexts: gls.size,
    glErrors: [...gls].map(g => g.isContextLost() ? -1 : g.getError()).filter(Boolean),
  })
  function visible(canvas) {
    if (!canvas.width || !canvas.height || !canvas.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false
    const r = canvas.getBoundingClientRect()
    return r.width > 0 && r.height > 0 && r.top < innerHeight && r.bottom > 0 && r.left < innerWidth && r.right > 0
  }
  window.sample = (target, dialog = false) => {
    const stage = document.querySelector(dialog ? '[role=dialog]:not([hidden])' : '.docs-primary .demo-stage')
    if (!stage) return null
    const canvases = [...stage.querySelectorAll('canvas')].filter(visible)
    const focused = canvases.filter(c => c.matches(target))
    const pixels = focused.map(c => {
      const copy = new OffscreenCanvas(c.width, c.height).getContext('2d')
      copy.drawImage(c, 0, 0)
      const data = copy.getImageData(0, 0, c.width, c.height).data
      let n = 0
      for (let i = 3; i < data.length; i += 4) if (data[i] > 0) n++
      return n
    })
    return { visible: canvases.length, target: focused.length, pixels, glCopies: focused.map(c => copies.get(c) || 0) }
  }
}
function painted(s, n) {
  return s?.target === n && s.pixels.every(Boolean) && s.glCopies.every(Boolean)
}
const clean = message => String(message).split('\n')[0].replace(/(?:file:\/\/)?\/(?:Users|var|private|tmp)\/\S+/g,'[local]').slice(0,200)
async function inspect(browser, page) {
  const { slug } = page
  const tab = await openTab(browser, { phone, inject: ['(' + install + ')()'] })
  const { send, evaluate, waitFor } = tab
  const row = { slug, console: [] }
  const sample = 'sample(' + JSON.stringify(targets[slug]) + ')'
  const count = slug === 'carousel' ? 2 : slug === 'radio' ? 3 : 1
  const check = (data, n) => '(' + painted + ')(' + data + ',' + n + ')'
  try {
    tab.on('Runtime.exceptionThrown', e => row.console.push(clean(e.exceptionDetails.exception?.description || e.exceptionDetails.text)))
    tab.on('Runtime.consoleAPICalled', e => {
      if (/error|warning/.test(e.type)) row.console.push(clean(e.args.map(a => a.value || a.description).join(' ')))
    })
    tab.on('Log.entryAdded', e => {
      if (/warning|error/.test(e.entry.level)) row.console.push(clean(e.entry.text))
    })
    await send('Log.enable')
    await send('Network.setBlockedURLs', { urls: ['*v.akalan.dev*', '*api.github.com*', '*api.open-meteo.com*'] })
    await tab.throttle(phone.cpu)
    await tab.goto(url + page.path)
    await waitFor("document.fonts.status === 'loaded' && !!document.querySelector('.docs-primary .demo-stage canvas')")
    await centre(tab)
    await waitFor(check(sample, count), 9000)
    await sleep(450)
    row.before = await evaluate(sample)
    if (['switch','checkbox','dialog'].includes(slug)) {
      await perform(tab,{ ...page, steps: page.steps.slice(0,2) })
      if (slug === 'dialog') {
        const modal = "sample('[role=dialog] > canvas', true)"
        await waitFor(check(modal, 1), 5000)
        row.openDialog = await evaluate(modal)
      } else {
        row.unchecked = await evaluate(`document.querySelector('.docs-primary .demo-stage [role=${slug}]').ariaChecked === 'false'`)
        row.firstTap = await evaluate(sample)
      }
      await perform(tab,{ ...page, steps: page.steps.slice(2) })
    } else await perform(tab,page)
    const end = endStateExpression(page)
    if (end) await waitFor('(' + end + ').ok', 5500)
    await sleep(slug === 'slide-to-confirm' ? 2550 : 850)
    row.outcome = end ? await evaluate(end) : await verifyPage(tab,page)
    row.after = await evaluate(sample)
    Object.assign(row, await evaluate('glReport()'))
    row.ok = !!(painted(row.before,count) && painted(row.after,count) && row.outcome.ok &&
      row.after.glCopies.every((n,i) => n > row.before.glCopies[i]) &&
      (row.unchecked == null || (row.unchecked && painted(row.firstTap,1))) &&
      (slug !== 'dialog' || painted(row.openDialog,1)) && row.contexts && !row.console.length && !row.glErrors.length)
  } catch (e) {
    row.error = clean(e.message)
    row.ok = false
    Object.assign(row, await evaluate('({...glReport(), snapshot:' + sample + '})').catch(() => ({})))
  } finally { await tab.close() }
  return row
}

const browser = await launch()
try {
  const rows = []
  for (const page of pagesOf(Object.keys(targets).join(','))) {
    const row = await inspect(browser,page)
    rows.push(row)
    console.error(page.slug, row.ok ? 'OK' : JSON.stringify(row))
  }
  const ok = rows.every(r => r.ok)
  console.log(JSON.stringify({ url, browser:(await browser.send('Browser.getVersion')).product,
    viewport:[phone.width,phone.height], dpr:phone.dpr, cpu:phone.cpu, ok, rows }, null, 2))
  if (!ok) process.exitCode = 1
} finally { await browser.close() }
