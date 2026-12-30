// Run against a served production site. A second loopback origin supplies a real non-CORS bitmap.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFileSync, writeFileSync } from 'node:fs'
import { launch, openTab, PHONE, sleep } from '../lib/cdp.mjs'
import { centre, pageOf, perform } from './pages.mjs'

const base = process.argv[2] ?? 'http://127.0.0.1:5222'
const baseline = process.argv.includes('--baseline')
const largeImage = process.argv.includes('--large')
const bitmap = readFileSync(new URL(largeImage ? '../../src/site/scenes/valley.webp' : '../../public/favicon.png', import.meta.url))
let clip
const media = createServer((req, res) => {
  if (req.url === '/clip') {
    res.writeHead(200, { 'Content-Type': 'video/webm', 'Content-Length': clip.length, 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }).end(clip)
    return
  }
  if (req.url === '/cors') res.setHeader('Access-Control-Allow-Origin', '*')
  res.writeHead(200, { 'Content-Type': largeImage ? 'image/webp' : 'image/png' }).end(bitmap)
})
const selector = '.docs-primary button[aria-pressed][data-glass-host]'

// Create a tiny, silent video in memory so the media check needs no external asset.
async function record() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')
  const stream = c.captureStream(15)
  const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8' })
  const chunks = []
  recorder.ondataavailable = e => chunks.push(e.data)
  const stopped = new Promise(resolve => { recorder.onstop = resolve })
  recorder.start()
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = i % 2 ? 'red' : 'blue'
    ctx.fillRect(0, 0, c.width, c.height)
    stream.getVideoTracks()[0].requestFrame()
    await new Promise(resolve => setTimeout(resolve, 70))
  }
  recorder.stop()
  await stopped
  stream.getTracks().forEach(track => track.stop())
  return Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer()))
}

function observe(selector) {
  window.IntersectionObserver = class extends IntersectionObserver {
    constructor(cb, options) {
      super((entries, observer) => {
        const last = entries.at(-1)
        if (!last.target.matches(selector) || !last.isIntersecting) return cb(entries, observer)
        const hidden = { target: last.target, isIntersecting: false }
        window.notify = (...states) => cb(states.map(on => on ? last : hidden), observer)
        window.notify(false, true)
      }, options)
    }
  }
}

// Track draws into a real snapshot separately from the 1x1 origin-clean probe.
async function install(origin) {
  const load = async cors => {
    const img = new Image()
    if (cors) img.crossOrigin = 'anonymous'
    img.src = origin + (cors ? '/cors' : '/foreign')
    await img.decode()
    return img
  }
  const foreign = await load(false)
  const safe = await load(true)
  const root = btn.parentElement
  root.dataset.glassSnapshotRoot = 'isolated'
  root.style.position = 'relative'
  const source = document.createElement('canvas')
  source.width = source.height = 32
  source.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
  // The readable image follows the mutable canvas in the same snapshot.
  // Its pixels must still be sampled after a failed origin check.
  safe.style.cssText = source.style.cssText
  root.prepend(source, safe)
  const video = document.createElement('video')
  video.style.cssText = source.style.cssText
  video.muted = true
  window.loadVideo = async cors => {
    // Keep both the node and currentSrc fixed while the request mode changes.
    if (cors) video.crossOrigin = 'anonymous'
    else video.removeAttribute('crossorigin')
    root.prepend(video)
    await new Promise((resolve, reject) => {
      video.onloadeddata = resolve
      video.onerror = () => reject(new Error('test video failed to load: ' + video.error?.message))
      video.src = origin + '/clip'
    })
    const check = document.createElement('canvas')
    check.width = check.height = 1
    const test = check.getContext('2d')
    test.drawImage(video, 0, 0)
    try { test.getImageData(0, 0, 1, 1); return true }
    catch (e) { if (e.name !== 'SecurityError') throw e; return false }
  }
  const ctx = source.getContext('2d', { willReadFrequently: true })
  const proto = CanvasRenderingContext2D.prototype
  const draw = proto.drawImage
  const gpu = WebGL2RenderingContext.prototype
  const upload = gpu.texSubImage2D
  let poisonUpload = false
  window.counts = {}
  proto.drawImage = function (image, ...args) {
    if (image === source) {
      if (this.canvas.width === 1) counts.probes++
      else counts.painted++
    }
    if (image === safe && this.canvas.width > 1 && this.canvas !== source) counts.sibling++
    if (image === video && this.canvas.width > 1 && this.canvas !== source) counts.video++
    if (this.canvas === btn.querySelector('canvas')) counts.output++
    return draw.call(this, image, ...args)
  }
  gpu.texSubImage2D = function (...args) {
    const layer = args.at(-1)
    if (poisonUpload && layer instanceof HTMLCanvasElement && !layer.isConnected && layer.getContext('2d')) {
      poisonUpload = false
      layer.getContext('2d').drawImage(foreign, 0, 0)
    }
    try { return upload.apply(this, args) }
    catch (error) {
      if (error.name === 'SecurityError') counts.rejected++
      throw error
    }
  }
  let width = Math.ceil(btn.getBoundingClientRect().width)
  window.sample = mode => {
    window.counts = { probes: 0, painted: 0, sibling: 0, video: 0, output: 0, rejected: 0 }
    if (mode === 'reset') source.width = 32
    if (mode === 'upload') poisonUpload = true
    ctx.drawImage(mode === 'taint' ? foreign : safe, 0, 0)
    try { ctx.getImageData(0, 0, 1, 1); counts.readable = true }
    catch (e) { if (e.name !== 'SecurityError') throw e; counts.readable = false }
    btn.style.setProperty('width', (width += 5) + 'px', 'important')
    btn.dispatchEvent(new Event('glass-measure'))
  }
}

async function check(browser, theme) {
  const tab = await openTab(browser, { phone: { ...PHONE, dpr: 2 }, theme,
    inject: ['(' + observe + ')(' + JSON.stringify(selector) + ')'] })
  const errors = []
  tab.on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.exception?.description ?? e.exceptionDetails.text))
  tab.on('Runtime.consoleAPICalled', e => { if (e.type === 'error') errors.push(e.args[0]?.value) })
  await tab.send('Network.setBlockedURLs', { urls: ['*v.akalan.dev*', '*api.github.com*', '*api.open-meteo.com*'] })
  const { evaluate, waitFor } = tab
  try {
    await tab.goto(base + '/components/button')
    await waitFor(`!!(window.btn = document.querySelector('${selector}'))`)
    await evaluate("btn.scrollIntoView({block:'center',behavior:'instant'})")
    await waitFor('!!window.notify')
    const ready = "btn.hasAttribute('data-glass-ready')"
    if (baseline) await sleep(3200)
    else await waitFor(ready, 6000)
    const first = await evaluate(ready)
    assert.equal(first, !baseline)
    await evaluate('notify(true)')
    // The unoptimized v0.9.0 shader can still be compiling after 6 seconds.
    // Keep the initial missed-visibility assertion above independent of recovery.
    await waitFor(ready, baseline ? 30000 : 6000)
    await sleep(500)
    await evaluate(`(${install})('http://127.0.0.1:${media.address().port}')`)
    const stages = {}
    for (const name of ['clean', 'taint', 'reset', 'upload', 'after']) {
      await evaluate(`sample('${name}')`)
      await sleep(650)
      const row = stages[name] = await evaluate('counts')
      console.log(theme, name, row)
      assert.equal(row.readable, name !== 'taint')
      if (baseline && name === 'taint') {
        assert.ok(row.rejected > 0 && errors.length && errors.every(e => e.includes('SecurityError')))
        break
      }
      if (!baseline) assert.ok(row.probes > 0, 'missing current origin check')
      assert.equal(row.painted > 0, name !== 'taint')
      assert.ok(row.sibling > 0, 'readable image was skipped')
      assert.ok(row.output > 0, 'glass did not draw')
      assert.equal(row.rejected, name === 'upload' ? 1 : 0)
    }
    if (!baseline) {
      clip ??= Buffer.from(await evaluate(`(${record})()`))
      assert.ok(clip.length > 128, 'missing video frames')
      for (const mode of ['cors', 'opaque', 'restored']) {
        const readable = mode !== 'opaque'
        assert.equal(await evaluate(`loadVideo(${readable})`), readable)
        await evaluate("sample('video')")
        await sleep(650)
        const row = stages[mode] = await evaluate('counts')
        assert.equal(row.video > 0, readable, mode)
        assert.ok(row.sibling && row.output && !row.rejected)
      }
      await evaluate("notify(true,false);sample('hidden')")
      await sleep(450)
      assert.equal(await evaluate('counts.output'), 0)
      await evaluate('notify(false,true)')
      await waitFor('counts.output > 0', 3000)
      const [x, y] = await evaluate('(()=>{const b=btn.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()')
      await tab.touch('touchStart', x, y)
      await tab.touch('touchEnd', x, y)
      await waitFor("btn.getAttribute('aria-pressed')==='true'")
      await evaluate('btn.focus()')
      for (const type of ['keyDown','keyUp']) await tab.send('Input.dispatchKeyEvent', {type,key:' ',code:'Space',windowsVirtualKeyCode:32})
      await waitFor("btn.getAttribute('aria-pressed')==='false'")
      assert.deepEqual(errors, [])
    }
    const expectedErrors = errors.splice(0).map(e => e.split('\n')[0])
    const page = pageOf('select')
    await tab.goto(base + (baseline ? page.path.replace(/^\/en\//, '/') : page.path))
    await waitFor("!!document.querySelector('.docs-primary [role=combobox]')")
    await centre(tab)
    await sleep(900)
    await perform(tab, page)
    await waitFor(`document.querySelector('.docs-primary [role=combobox]').textContent.includes('Next-day delivery')
      && document.querySelector('.docs-primary [name=delivery]')?.value === 'express'
      && document.querySelector('.docs-primary [role=combobox]').getAttribute('aria-expanded') !== 'true'`, 4500)
    assert.deepEqual(errors, [])
    return { theme, first, stages, expectedErrors, select: 'express', touchAndKeyboard: baseline ? null : true }
  } finally { await tab.close() }
}
const browser = await launch()
try {
  await new Promise(resolve => media.listen(0, '127.0.0.1', resolve))
  const results = []
  for (const theme of ['light', 'dark']) results.push(await check(browser, theme))
  const out = process.argv.indexOf('--out')
  if (out >= 0) writeFileSync(process.argv[out + 1], JSON.stringify(results, null, 2) + '\n')
  console.log('Both themes passed', base)
} finally {
  media.close()
  await browser.close()
}
