// node perf/kit/offscreen.mjs http://127.0.0.1:5222 perf/out/phase7/offscreen.json --expect-release
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { launch, openTab, PHONE, sleep } from '../lib/cdp.mjs'
import { centre, pageOf, perform } from './pages.mjs'

function instrument() {
  const ids = new WeakMap(), textures = new Map(), contexts = new Set(), states = new WeakMap()
  const paints = new WeakMap(), errors = []
  const releases = []
  let created = 0, deleted = 0
  const proto = WebGL2RenderingContext.prototype
  const hook = (name, fn) => {
    const original = proto[name]
    proto[name] = function (...args) {
      const result = original.apply(this, args)
      if (!states.has(this)) {
        contexts.add(this)
        states.set(this, { unit: this.TEXTURE0, bound: new Map() })
      }
      fn(states.get(this), args, result)
      return result
    }
  }
  hook('createTexture', (_, args, texture) => {
    if (texture) ids.set(texture, ++created)
  })
  hook('deleteTexture', (_, [texture]) => {
    if (!ids.has(texture)) return
    releases.push({ id: ids.get(texture), at: performance.now() })
    textures.delete(ids.get(texture))
    ids.delete(texture)
    deleted++
  })
  hook('activeTexture', (s, [unit]) => { s.unit = unit })
  hook('bindTexture', (s, [target, texture]) => {
    if (target === 3553) s.bound.set(s.unit, ids.get(texture))
  })
  const size = (s, target, w, h) => {
    const id = s.bound.get(s.unit)
    if (target === 3553 && id && w && h) textures.set(id, w * h)
  }
  hook('texStorage2D', (s, [target, , , w, h]) => size(s, target, w, h))
  hook('texImage2D', (s, a) => {
    if (a[1] !== 0) return
    const source = a.length === 6 ? a[5] : null
    size(s, a[0], source ? source.width : a[3], source ? source.height : a[4])
  })
  const p = CanvasRenderingContext2D.prototype
  const draw = p.drawImage
  p.drawImage = function (...args) {
    const result = draw.apply(this, args)
    if (this.canvas.isConnected) paints.set(this.canvas, (paints.get(this.canvas) || 0) + 1)
    return result
  }
  window.snapshot = () => {
    const canvases = [...document.querySelectorAll('canvas')]
    const describe = c => {
      if (!c) return null
      const r = c.getBoundingClientRect()
      return { width: c.width, height: c.height, pixels: c.width * c.height, paints: paints.get(c) ?? 0,
        hidden: !!c.closest('[hidden]'),
        visible: r.height > 0 && r.width > 0 && r.bottom > 0 && r.top < innerHeight }
    }
    for (const gl of contexts) {
      const code = gl.getError()
      if (code) errors.push(code)
    }
    return {
      time: performance.now(), leftAt: window.leftAt, releases,
      y: window.scroller?.scrollTop ?? scrollY,
      target: describe(document.querySelector('.docs-primary .demo-stage canvas')),
      panel: describe(document.querySelector('canvas:has(+ [data-glass-hold])')),
      domCanvases: canvases.length, canvasPixels: canvases.reduce((n, c) => n + c.width * c.height, 0),
      created, deleted, textures: Object.fromEntries(textures),
      texturePixels: [...textures.values()].reduce((a, b) => a + b, 0),
      errors,
    }
  }
}

const [url, out] = process.argv.slice(2)
const expectRelease = process.argv.includes('--expect-release')
if (!url || !out) throw new Error('Expected <url> <output.json>')
const profile = { ...PHONE, dpr: 2, cpu: 6 }
const report = { url, profile, scope: 'Whole document attached canvas backing pixels and all WebGL2 TEXTURE_2D level-0 pixels allocated via texStorage2D/texImage2D less deleteTexture. Excludes detached canvases, mipmaps, framebuffers and actual driver memory. IDs are page-local.', pages: {} }
async function check(browser, slug) {
  const tab = await openTab(browser, { phone: profile, inject: ['(' + instrument + ')()'] })
  const { send, evaluate, waitFor } = tab
  const page = pageOf(slug)
  const data = report.pages[slug] = { errors: [] }
  tab.on('Runtime.exceptionThrown', e => data.errors.push(e.exceptionDetails.exception?.description ?? e.exceptionDetails.text))
  tab.on('Runtime.consoleAPICalled', e => { if (e.type === 'error') data.errors.push(e.args[0]?.value) })
  const snap = async name => {
    const r = data[name] = await evaluate('snapshot()')
    assert.deepEqual(r.errors, [])
    console.log(slug, name, r.target, r.texturePixels, r.deleted)
    return r
  }
  try {
    await send('Network.setBlockedURLs', { urls: ['*v.akalan.dev*', '*api.github.com*', '*api.open-meteo.com*'] })
    await tab.throttle()
    await tab.goto(url + page.path)
    await waitFor('!!snapshot().target')
    await centre(tab)
    await waitFor('snapshot().target?.paints > 0 && snapshot().target.visible')
    await sleep(900)
    const start = await snap('start')
    if (slug === 'select') {
      await perform(tab, { steps: [page.steps[0]] })
      await waitFor('snapshot().panel?.paints > 0')
      await sleep(1000)
      await snap('open')
      await perform(tab, { steps: [['key', 'Escape']] })
      await waitFor("document.querySelector('.docs-primary [role=combobox]').getAttribute('aria-expanded') !== 'true'")
      await sleep(3800)
      const closed = await snap('closed')
      if (expectRelease) {
        assert.equal(closed.panel?.pixels ?? 0, 0, 'closed popup canvas still allocated')
        assert.ok(closed.texturePixels < data.open.texturePixels, 'closed popup texture still allocated')
      }
    }
    // Move the actual scroll container even if the initial touch is over an interactive track.
    await evaluate(`(() => {
      const stage = document.querySelector('.docs-primary .demo-stage')
      // A layout read can show the new position before the renderer has
      // delivered the intersection change, especially during shader startup.
      const observer = new IntersectionObserver(entries => {
        if (!entries.at(-1).isIntersecting) {
          window.leftAt = performance.now()
          observer.disconnect()
        }
      })
      observer.observe(stage.querySelector('canvas'))
      let parent = stage.parentElement
      while (parent && !(parent.scrollHeight > parent.clientHeight && /auto|scroll/.test(getComputedStyle(parent).overflowY))) parent = parent.parentElement
      window.scroller = parent ?? document.scrollingElement
      scroller.scrollBy({top: 1260, behavior: 'instant'})
    })()`)
    await waitFor("!!window.leftAt && document.querySelector('.docs-primary .demo-stage').getBoundingClientRect().bottom < 0", 10000)
    await snap('away')
    await evaluate('new Promise(resolve => setTimeout(resolve, 3800))')
    const away = await snap('settled')
    assert.ok(away.target && !away.target.visible)
    await centre(tab)
    await waitFor('snapshot().target?.visible && snapshot().target.pixels > 0')
    await sleep(900)
    const back = await snap('back')
    assert.equal(back.target.pixels, start.target.pixels)
    assert.ok(back.target.paints > away.target.paints, 'no draw after reentry')
    await perform(tab, slug === 'slider'
      ? { steps: [['drag', { sel: '[data-slot=slider-track]' }, [0.42, 0.5], [0.85, 0.5], 24, 22]] }
      : page)
    const outcome = {
      button: "document.querySelector('.docs-primary button[aria-pressed]').getAttribute('aria-pressed') === 'true'",
      slider: "Number(document.querySelector('.docs-primary [role=slider]').value) > 60",
      select: "document.querySelector('.docs-primary [name=delivery]')?.value === 'express'",
    }[slug]
    await waitFor(outcome, 5000)
    await sleep(900)
    const final = await snap('interacted')
    assert.ok(final.target.paints > away.target.paints)
    assert.deepEqual(data.errors, [])
    data.interaction = { assertion: outcome, ok: true }
    data.released = Object.entries(start.textures).reduce((sum, [id, pixels]) =>
      sum + (id in away.textures ? 0 : pixels), 0)
    if (expectRelease) assert.ok(data.released > 0, 'no initial texture released: ' + slug)
  } finally { await tab.close() }
}
const browser = await launch()
try {
  for (const slug of ['select', 'slider', 'button']) {
    try { await check(browser, slug) }
    finally { writeFileSync(out, JSON.stringify(report, null, 2) + '\n') }
  }
} finally { await browser.close() }
