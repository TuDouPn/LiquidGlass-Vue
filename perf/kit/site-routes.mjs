// Two Vite production builds served by perf/lib/serve.mjs --gzip.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { launch, openTab, PHONE, sleep } from '../lib/cdp.mjs'
import { perform, pagesOf, verifyPage } from './pages.mjs'
import { catalogEntry } from './catalog-entry.mjs'
import { compare } from './stats.mjs'

const args = process.argv.slice(2)
const opt = (key, fallback) => args.includes('--' + key) ? args[args.indexOf('--' + key) + 1] : fallback
const out = opt('out', 'perf/out/routes/results')
const rounds = Number(opt('rounds', 4))
const network = args.includes('--slow-4g')
  ? { offline: false, latency: 150, downloadThroughput: 1600000 / 8, uploadThroughput: 750000 / 8, connectionType: 'cellular4g' }
  : null
const sites = { a: opt('a', 'http://127.0.0.1:5221'), b: opt('b', 'http://127.0.0.1:5222') }
const selectors = {
  button: '.docs-primary .demo-content button[aria-pressed]',
  select: '.docs-primary .demo-content [role=combobox]',
  changelog: '.timeline .release-changes',
  components: '.component-catalog .category-tabs [role=radio]',
  home: '.hero-entrance [role=slider]',
}
const codeTab = '.docs-primary [id$="-tab-code"]'

function observe(selector) {
  performance.setResourceTimingBufferSize(1000)
  const tasks = []
  new PerformanceObserver(list => tasks.push(...list.getEntries())).observe({ type: 'longtask', buffered: true })
  const state = window.siteRun = { tasks }
  const observer = new MutationObserver(() => {
    if (!document.querySelector('#app[data-v-app] ' + selector)) return
    observer.disconnect()
    state.ready = performance.now()
  })
  observer.observe(document, { childList: true, subtree: true })
  const contexts = new Set()
  const get = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (type, ...args) {
    const ctx = get.call(this, type, ...args)
    if (ctx && type.startsWith('webgl')) contexts.add(ctx)
    return ctx
  }
  window.glErrors = () => [...contexts].map(ctx => ctx.getError()).filter(Boolean)
  window.scripts = () => performance.getEntriesByType('resource').filter(r =>
    r.name.startsWith(location.origin + '/') && /\.js$/.test(r.name) && r.encodedBodySize
  ).map(r => [new URL(r.name).pathname.split('/').pop(), r.encodedBodySize, r.decodedBodySize])
}

async function measure(side, page) {
  const browser = await launch()
  try {
    const selector = selectors[page.slug]
    assert.ok(selector)
    const tab = await openTab(browser, {
      phone: { ...PHONE, dpr: 2 }, inject: ['(' + observe + ')(' + JSON.stringify(selector) + ')'],
    })
    const { evaluate, on, send, waitFor } = tab
    const errors = []
    on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.exception?.description ?? e.exceptionDetails.text))
    on('Runtime.consoleAPICalled', e => {
      if (['warning', 'error'].includes(e.type)) errors.push(e.args.map(a => a.value ?? a.description))
    })
    on('Network.responseReceived', ({ response: r }) => {
      if (r.url.startsWith(sites[side]) && r.status >= 400) errors.push([r.status, r.url])
    })
    await send('Network.setBlockedURLs', { urls: ['*v.akalan.dev*', '*api.github.com*', '*api.open-meteo.com*'] })
    if (network) await send('Network.emulateNetworkConditions', network)
    await tab.throttle(6)
    await tab.goto(sites[side] + page.path)
    await waitFor('siteRun.ready && document.fonts.status === "loaded"')
    // Capture the complete initial request set even with delayed imports.
    // Keep the same ready timestamp and blocking window on both builds.
    if (network) await waitFor(`performance.getEntriesByType('resource')
      .every(r => performance.now() - r.responseEnd > 600)`, 30000)
    await sleep(page.slug === 'home' ? 5200 : 2500)
    const { viewport, js, metrics } = await evaluate(`({
      viewport:[innerWidth, innerHeight, devicePixelRatio], js:scripts(),
      metrics:{
        fcp:performance.getEntriesByName('first-contentful-paint')[0].startTime,
        ready:siteRun.ready,
        htmlBytes:performance.getEntriesByType('navigation')[0].encodedBodySize,
        cssBytes:performance.getEntriesByType('resource')
          .filter(r=>r.name.startsWith(location.origin+'/')&&/\\.css$/.test(r.name))
          .reduce((sum,r)=>sum+r.encodedBodySize,0),
        blocking:siteRun.tasks.filter(t=>t.startTime < siteRun.ready + 2000).reduce((sum,t)=>sum+t.duration-50,0)
      }
    })`)
    assert.deepEqual(viewport, [393, 780, 2])
    metrics.requests = js.length
    metrics.jsBytes = js.reduce((sum, r) => sum + r[1], 0)
    // The preload manifest is part of the HTML. Count it even when fewer
    // JavaScript modules are transferred. Excludes images, fonts and headers.
    metrics.pageBytes = metrics.htmlBytes + metrics.cssBytes + metrics.jsBytes
    metrics.decoded = js.reduce((sum, r) => sum + r[2], 0)
    assert.ok(metrics.jsBytes > 0 && metrics.jsBytes < metrics.decoded)
    let verification
    if (page.slug === 'home') {
      await perform(tab, catalogEntry)
      await sleep(catalogEntry.after)
      verification = await verifyPage(tab, catalogEntry)
      const t = verification.times
      metrics.transition = t.ready - t.start
      metrics.releaseToReady = Math.max(0, t.ready - t.release)
      metrics.update = t.updated - t['update-start']
      metrics.scroll = t['first-scroll'] - t.fling
    } else if (page.slug === 'select' || page.slug === 'button') {
      await evaluate(`(() => {
        const tab = document.querySelector('${codeTab}')
        tab.scrollIntoView({block:'center',behavior:'instant'})
        tab.addEventListener('click', () => {
          siteRun.clicked = performance.now()
          const observer = new MutationObserver(() => {
            const code = document.querySelector('.docs-primary .example-code pre code')
            if (!code?.textContent.includes('@thegw/liquidglass-vue')) return
            siteRun.shown = performance.now()
            observer.disconnect()
          })
          observer.observe(document.querySelector('.docs-primary'), {childList:true,subtree:true})
        }, {capture:true,once:true})
      })()`)
      await sleep(300)
      await perform(tab, { steps: [['tap', { sel: codeTab, page: true }]] })
      await waitFor('siteRun.shown && document.querySelector(".docs-primary .code-token")')
      metrics.code = await evaluate('siteRun.shown - siteRun.clicked')
      verification = await evaluate(`({ok:document.querySelector('.docs-primary .example-code pre code').textContent.includes('${page.slug === 'button' ? 'GlassButton' : 'GlassSelect'}')})`)
    } else {
      // Use the page margin rather than a carousel or another draggable control.
      await tab.touch('touchStart', 10, 650)
      for (let i = 1; i <= 10; i++) {
        await sleep(20)
        await tab.touch('touchMove', 10, 650 - i * 45)
      }
      await tab.touch('touchEnd')
      await waitFor('scrollY > 200', 5000)
      verification = await evaluate('({ok:scrollY > 200, scrollY})')
    }
    const extra = await evaluate('scripts()')
    const added = extra.filter(item => js.every(r => r[0] !== item[0]))
    if (page.slug === 'button' || page.slug === 'select') {
      metrics.addedBytes = added.reduce((sum, r) => sum + r[1], 0)
    }
    assert.ok(verification.ok)
    assert.equal(await evaluate('document.hidden'), false)
    assert.deepEqual(await evaluate('glErrors()'), [])
    assert.deepEqual(errors, [])
    assert.ok(Object.values(metrics).every(Number.isFinite))
    const navigation = await evaluate(`(() => {
      const n = performance.getEntriesByType('navigation')[0]
      return { request: n.requestStart, response: n.responseStart, end: n.responseEnd,
        protocol: n.nextHopProtocol, ttfb: n.responseStart - n.requestStart }
    })()`)
    if (network) assert.ok(navigation.ttfb >= network.latency * .8, JSON.stringify(navigation))
    return { side, viewport, metrics, verification, errors, js, added, network, navigation }
  } finally {
    await browser.close()
  }
}

mkdirSync(out, { recursive: true })
for (const page of pagesOf(opt('pages', Object.keys(selectors).join(',')))) {
  const rows = []
  for (let round = 0; round < rounds; round++) {
    for (const side of (round % 2 ? ['b','a'] : ['a','b'])) {
      const row = await measure(side, page)
      rows.push({ round, ...row })
      console.log(page.slug, round, side, JSON.stringify(row.metrics))
    }
  }
  const sample = side => rows.filter(row => row.side === side).map(row => row.metrics)
  const comparison = compare(sample('a'), sample('b'))
  writeFileSync(resolve(out, page.slug + '.json'), JSON.stringify({ rows, comparison }, null, 2) + '\n')
}
