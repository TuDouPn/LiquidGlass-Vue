// Run against the two gzip production servers on :5221 and :5222.
// --out <dir> --pages home,components,button,guide. PRERENDER_LANG=en for English.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { launch, openTab, PHONE, sleep } from '../../lib/cdp.mjs'
import { centre, pagesOf, perform, verifyPage } from '../../kit/pages.mjs'
import { catalogEntry } from '../../kit/catalog-entry.mjs'
import { compare } from '../../kit/stats.mjs'

const { values } = parseArgs({ options: {
  out: { type: 'string', default: join(import.meta.dirname, 'final') },
  pages: { type: 'string', default: 'home,components,button,guide' },
  rounds: { type: 'string', default: '4' },
} })
const rounds = Number(values.rounds)
assert.ok(Number.isInteger(rounds) && rounds > 0)
const lang = process.env.PRERENDER_LANG ?? 'zh-CN'
assert.ok(['zh-CN', 'en'].includes(lang))
const selectors = {
  home: '.hero-entrance [role=slider]',
  components: '.component-catalog .category-tabs [role=radio]',
  button: '.docs-primary .demo-content button[aria-pressed]',
  guide: '.guide .code-block .code-head button',
  changelog: '.timeline .release-changes',
}

function observe(selector, language) {
  if (language === 'zh-CN') localStorage.removeItem('liquidglass-vue-language')
  performance.setResourceTimingBufferSize(1000)
  const state = window.siteRun = {
    prerender: false, paints: [], visible: [], shifts: [], lcp: [],
  }
  const watch = (type, fn) => {
    if (PerformanceObserver.supportedEntryTypes.includes(type)) {
      new PerformanceObserver(list => list.getEntries().forEach(fn)).observe({ type, buffered: true })
    }
  }
  watch('largest-contentful-paint', e => state.lcp.push({ time: e.startTime, tag: e.element?.localName, id: e.id }))
  watch('layout-shift', e => {
    if (!e.hadRecentInput) state.shifts.push({ time: e.startTime, value: e.value })
  })
  // Only measure the actual title text. The home logo animation, navigation,
  // and page footer can produce early paint entries unrelated to this title.
  watch('element', e => {
    if (e.identifier.startsWith('title-') && e.renderTime > 0 && e.intersectionRect.width && e.intersectionRect.height) {
      state.paints.push({ time: e.renderTime, title: e.identifier })
    }
  })
  const visibility = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (e.isVisible && e.isIntersecting && e.intersectionRect.width && e.intersectionRect.height) {
        state.visible.push({ time: e.time, title: e.target.getAttribute('elementtiming') })
        visibility.unobserve(e.target)
      }
    }
  }, { trackVisibility: true, delay: 100 })
  const observed = new WeakSet()
  const observer = new MutationObserver(() => {
    const root = document.getElementById('app')
    if (!root) return
    state.prerender ||= root.hasAttribute('data-prerender')
    const live = root.hasAttribute('data-v-app') && !root.hasAttribute('data-prerender')
    if (live) state.mounted ??= performance.now()
    for (const h of root.querySelectorAll('h1')) {
      const title = h.querySelector('span') ?? h
      if (observed.has(title) || !title.textContent.trim()) continue
      observed.add(title)
      title.setAttribute('elementtiming', live ? 'title-live' : 'title-static')
      visibility.observe(title)
    }
    if (live && root.querySelector(selector)) {
      state.ready = performance.now()
      observer.disconnect()
    }
  })
  observer.observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-v-app', 'data-prerender'] })
  const contexts = new Set()
  const get = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (type, ...args) {
    const ctx = get.call(this, type, ...args)
    if (ctx && type.startsWith('webgl')) contexts.add(ctx)
    return ctx
  }
  window.readGL = () => [...contexts].map(ctx => ctx.isContextLost() ? -1 : ctx.getError())
}

// Peak layout shift session, with a one-second gap or five-second cap.
function cls(shifts) {
  let max = 0, value = 0, start = 0, last = 0
  for (const { time, value: shift } of shifts) {
    if (!value || time - last >= 1000 || time - start >= 5000) {
      start = time
      value = 0
    }
    value += shift
    max = Math.max(max, value)
    last = time
  }
  return max
}

function snapshot() {
  const nav = performance.getEntriesByType('navigation')[0]
  const resources = performance.getEntriesByType('resource').filter(r => r.name.startsWith(location.origin + '/') && r.encodedBodySize)
  const js = resources.filter(r => /\.js$/.test(r.name))
  const bytes = entries => entries.reduce((n, r) => n + r.encodedBodySize, 0)
  return {
    lang: document.documentElement.lang, path: location.pathname,
    viewport: [innerWidth, innerHeight, devicePixelRatio], hidden: document.hidden,
    title: document.querySelector('#app h1').textContent.trim(),
    ...window.siteRun,
    metrics: {
      fcp: performance.getEntriesByName('first-contentful-paint')[0].startTime,
      lcp: window.siteRun.lcp.at(-1)?.time,
      mounted: window.siteRun.mounted, ready: window.siteRun.ready,
      htmlBytes: nav.encodedBodySize, htmlDecoded: nav.decodedBodySize,
      jsRequests: js.length, jsBytes: bytes(js),
      pageBytes: nav.encodedBodySize + bytes(resources.filter(r => /\.(js|css)$/.test(r.name))),
      totalBytes: nav.encodedBodySize + bytes(resources),
    },
  }
}

async function interact(tab, page) {
  if (page.slug === 'home') {
    await perform(tab, catalogEntry)
    await sleep(catalogEntry.after)
    return verifyPage(tab, catalogEntry)
  }
  if (page.slug === 'button') {
    await centre(tab)
    await perform(tab, page)
    await tab.waitFor(`document.querySelector('.docs-primary .demo-content button[aria-pressed=true]') !== null`, 5000)
    return { ok: true, pressed: true }
  }
  if (page.slug === 'guide') {
    await perform(tab, { steps: [['tap', { sel: '.mobile-menu', page: true }]] })
    await tab.waitFor(`document.querySelector('.mobile-menu').getAttribute('aria-expanded') === 'true'`, 5000)
    return { ok: true, menu: true }
  }
  await perform(tab, { steps: [['fling', 540]] })
  return tab.evaluate('({ ok:scrollY>200, scrollY })')
}

async function measure(page, side, round) {
  const origin = 'http://127.0.0.1:' + (side === 'a' ? 5221 : 5222)
  const selector = selectors[page.slug]
  assert.ok(selector, page.slug)
  const browser = await launch()
  try {
    const tab = await openTab(browser, {
      phone: { ...PHONE, dpr: 2 },
      inject: ['(' + observe + ')(' + JSON.stringify(selector) + ',' + JSON.stringify(lang) + ')'],
    })
    const errors = []
    tab.on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.exception?.description ?? e.exceptionDetails.text))
    tab.on('Runtime.consoleAPICalled', e => {
      if (['error', 'warning'].includes(e.type)) errors.push(e.args.map(a => a.value ?? a.description))
    })
    tab.on('Network.responseReceived', ({ response: r }) => {
      if (r.url.startsWith(origin + '/') && r.status >= 400) errors.push([r.status, r.url])
    })
    await tab.send('Network.setBlockedURLs', { urls: ['*v.akalan.dev*', '*api.github.com*', '*api.open-meteo.com*'] })
    await tab.throttle(6)
    await tab.goto(origin + page.path)
    await tab.waitFor('siteRun.ready && document.fonts.status === "loaded"')
    await sleep(page.slug === 'home' ? 5200 : 2500)
    const row = await tab.evaluate('(' + snapshot + ')()')
    const { metrics } = row
    metrics.cls = cls(row.shifts)
    // No DOM-time fallback for unavailable paint or visibility metrics.
    metrics.titlePaint = row.paints[0]?.time ?? null
    metrics.titleVisible = row.visible[0]?.time ?? null
    assert.deepEqual(row.viewport, [393, 780, 2])
    assert.equal(row.hidden, false)
    assert.equal(row.lang, lang)
    assert.equal(row.path, page.path)
    assert.ok(row.title && metrics.ready >= metrics.mounted && metrics.mounted > 0)
    assert.ok(metrics.fcp > 0 && metrics.lcp > 0 && metrics.jsBytes > 0 && metrics.htmlBytes > 0)
    const verification = await interact(tab, page)
    assert.ok(verification.ok)
    const gl = await tab.evaluate('readGL()')
    assert.ok(gl.every(code => code === 0))
    assert.equal(await tab.evaluate('document.hidden'), false)
    assert.deepEqual(errors, [])
    return { side, round, cpu: 6, ...row, verification, gl, errors }
  } finally {
    await browser.close()
  }
}

mkdirSync(values.out, { recursive: true })
for (const page of pagesOf(values.pages, [{ slug: 'guide', path: '/guide' }])) {
  const rows = []
  const samples = side => rows.filter(row => row.side === side).map(row => row.metrics)
  for (let round = 0; round < rounds; round++) {
    for (const side of round % 2 ? ['b', 'a'] : ['a', 'b']) {
      const row = await measure(page, side, round)
      assert.equal(row.title, rows[0]?.title ?? row.title)
      rows.push(row)
      console.log(page.slug, round, side, row.prerender, JSON.stringify(row.metrics))
    }
  }
  const comparison = compare(samples('a'), samples('b'))
  for (const key of ['titlePaint', 'titleVisible']) {
    if (comparison[key]?.n !== rounds) comparison[key] = { verdict: 'unavailable' }
  }
  writeFileSync(join(values.out, page.slug + '.json'), JSON.stringify({ rows, comparison }, null, 2) + '\n')
}
