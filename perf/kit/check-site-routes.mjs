// node perf/kit/check-site-routes.mjs --url http://127.0.0.1:5222
// Add --eager for the original build, which has no source request to delay.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DESKTOP, PHONE, launch, openTab, sleep } from '../lib/cdp.mjs'

const args = process.argv.slice(2)
const url = new URL(args.includes('--url') ? args[args.indexOf('--url') + 1] : 'http://127.0.0.1:5222').origin
const eager = args.includes('--eager')
const { name } = JSON.parse(readFileSync('package.json', 'utf8'))
const primary = '.docs-primary'
const variant = '#examples .docs-example'
const codeTab = ' [role=tablist] [id$="-tab-code"]'
const previewTab = ' [role=tablist] [id$="-tab-preview"]'
const q = selector => `document.querySelector(${JSON.stringify(selector)})`
const example = (panel = primary) => q(panel + ' .example-code pre code')

// Check the entire copyable SFC against the matching preview file. The
// selected examples use simple single-quoted t() calls and no escaped quotes.
function expected(slug, english, surface, quick) {
  let code = readFileSync(`src/site/examples/${slug}.vue`, 'utf8').replaceAll('\r\n', '\n').trim()
    .replace("import { t } from '../locale'\n", '')
    .replace(/\bt\(('.*?'), ('.*?')\)/g, english ? '$2' : '$1')
    .replace("from '../../components'", `from '${name}'\nimport '${name}/style.css'`)
  if (surface) code = code.replace("surface: 'hybrid'", `surface: '${surface}'`)
  if (quick) code = code.replace('quick: false', 'quick: true')
  return code
}

function probe() {
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: async value => { window.lastCopy = value } },
  })
  const get = HTMLCanvasElement.prototype.getContext
  const contexts = new Set()
  HTMLCanvasElement.prototype.getContext = function (type, ...args) {
    const context = get.call(this, type, ...args)
    if (context && type.startsWith('webgl')) contexts.add(context)
    return context
  }
  window.glErrors = () => [...contexts].map(gl => gl.getError()).filter(Boolean)
}

async function checkHeader({ evaluate, send, waitFor }) {
  async function press(key, keyCode) {
    for (const type of ['rawKeyDown', 'keyUp']) {
      await send('Input.dispatchKeyEvent', { type, key, code: key === ' ' ? 'Space' : key, windowsVirtualKeyCode: keyCode })
    }
  }
  const menu = q('.mobile-menu')
  await evaluate(menu + '.focus()')
  await press(' ', 32)
  await waitFor(menu + '.ariaExpanded==="true"')
  await press('Tab', 9)
  assert.ok(await evaluate('document.activeElement.matches(".mobile-nav a")'), 'Tab should enter the open navigation')
  await press('Escape', 27)
  assert.ok(await evaluate(menu + '.ariaExpanded==="false" && document.activeElement===' + menu))
  await press(' ', 32)
  for (let i = 0; i < 5; i++) await press('Tab', 9)
  assert.equal(await evaluate(menu + '.ariaExpanded'), 'false', 'Leaving the menu should close it')

  await evaluate(q('button[aria-label="Search components"]') + '.click()')
  await send('Input.insertText', { text: 'glass' })
  await press('ArrowUp', 38)
  await waitFor(q('.search-results') + '.scrollTop > 0')
  await press('Backspace', 8)
  const highlighted = await evaluate(`(() => {
    const input = document.querySelector('.site-search input')
    const current = document.querySelector('.search-highlight')
    const box = current.getBoundingClientRect()
    const list = current.closest('ul').getBoundingClientRect()
    return [box.top >= list.top && box.bottom <= list.bottom, current.pathname,
      document.getElementById(input.getAttribute('aria-activedescendant')) === current]
  })()`)
  assert.deepEqual(highlighted, [true, '/en/components/button', true], 'The announced target must be visible after editing')
  await press('Enter', 13)
  await waitFor('location.pathname === "/en/components/button" && !document.querySelector(".site-search[open]")')
  console.log('Mobile navigation focus, Escape, tab exit and search result visibility OK')
}

async function checkMobileCheckbox(tab) {
  const { evaluate, waitFor, send, touch } = tab
  // Exercise first use without an idle callback, including browsers without one.
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.requestIdleCallback = undefined' })
  await send('Emulation.setEmulatedMedia', { features: [
    { name: 'prefers-reduced-motion', value: 'no-preference' },
    { name: 'prefers-color-scheme', value: 'dark' },
  ] })
  await tab.goto(url + '/en/components/checkbox')
  const box = q('.docs-primary [role=checkbox]')
  await waitFor(box + '?.querySelector("canvas")')
  await evaluate(box + ".scrollIntoView({block:'center', behavior:'instant'})")
  await waitFor(box + '.querySelector("canvas").width > 0 && !' + box + '.querySelector("span[aria-hidden]")')
  await sleep(300)
  const [x, y] = await evaluate(`(() => {
    const box = ${box}
    const canvas = box.querySelector('canvas')
    const before = canvas.toDataURL()
    window.addEventListener('pointerdown', () => {
      window.press = [canvas.toDataURL() !== before, box.ariaChecked]
    }, { once: true })
    const r = box.getBoundingClientRect()
    return [r.x + r.width / 2, r.y + r.height / 2]
  })()`)
  await touch('touchStart', x, y)
  assert.deepEqual(await evaluate('window.press'), [true, 'true'], 'Press feedback before the next frame, without toggling')
  await send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
  assert.equal(await evaluate(box + '.ariaChecked'), 'true')
  await touch('touchStart', x, y)
  await touch('touchEnd')
  await waitFor(box + '.ariaChecked === "false"')
  console.log('Checkbox press, cancel and single toggle OK')

  const index = q('#docs-nav-links')
  assert.equal(await evaluate(index + '.querySelectorAll("a").length'), 0)
  await evaluate(q('.docs-nav-toggle') + '.click()')
  await waitFor(index + `.querySelector('a[aria-current="page"]')?.pathname === '/en/components/checkbox'`)
  await evaluate(q('.docs-filter input') + '.focus()')
  await send('Input.insertText', { text: 'GlassSlider' })
  await waitFor(index + `.querySelector('a')?.pathname === '/en/components/slider'`)
  await evaluate(index + `.querySelector('a').click()`)
  await waitFor(q('.docs-primary [role=slider]') + ' && ' + q('.docs-nav-toggle') + '.ariaExpanded==="false"')
  console.log('Mobile documentation menu opens, filters, navigates and closes OK')

  await tab.goto(url + '/components/checkbox')
  await waitFor(box + '?.querySelector("canvas")')
  await send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 780, deviceScaleFactor: 2, mobile: true })
  await waitFor(index + `.querySelector('a[aria-current="page"]')?.pathname === '/components/checkbox'`)
  assert.ok(await evaluate(index + '.clientHeight > 0'))
  console.log('Widening the screen reveals the current Chinese documentation link OK')
}

async function check(browser, mobile) {
  const tab = await openTab(browser, {
    phone: mobile ? { ...PHONE, dpr: 2 } : DESKTOP,
    inject: ['(' + probe + ')()', `localStorage.setItem('liquidglass-vue-theme', '${mobile ? 'dark' : 'light'}')`],
  })
  const { send, on, evaluate, waitFor } = tab
  const errors = []
  await send('Network.setBlockedURLs', { urls: ['*v.akalan.dev*', '*api.github.com*', '*api.open-meteo.com*'] })
  await send('Log.enable')
  on('Log.entryAdded', ({ entry }) => {
    if (entry.level === 'error' && (!entry.url || entry.url.startsWith(url))) errors.push(entry.text)
  })
  on('Runtime.consoleAPICalled', e => {
    if (e.type === 'error' || e.type === 'warning') errors.push(e.args.map(a => a.value ?? a.description))
  })
  on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.exception?.description ?? e.exceptionDetails.text))
  on('Network.responseReceived', ({ response }) => {
    if (response.url.startsWith(url) && response.status >= 400) errors.push([response.status, response.url])
  })
  const clean = async () => {
    assert.deepEqual(await evaluate('glErrors()'), [])
    assert.deepEqual(errors, [])
  }
  const click = selector => evaluate(q(selector) + '.click()')
  const link = path => click(`#docs-nav-links a[href="/en${path}"]`)
  const mouseClick = async selector => {
    await waitFor(q(selector) + '?.getClientRects().length')
    const point = await evaluate(`(() => {
      const box = ${q(selector)}.getBoundingClientRect()
      return [box.x + box.width / 2, box.y + box.height / 2]
    })()`)
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await tab.mouse(type, ...point)
  }
  const changeLanguage = async lang => {
    await mouseClick('.header-language')
    await mouseClick(`.language-menu [lang="${lang}"]`)
    await waitFor(`document.documentElement.lang === "${lang}" && !document.querySelector('.header-language[aria-expanded=true]')`)
  }
  const copy = async (code, panel = primary) => {
    await waitFor(example(panel) + '?.textContent.length > 0')
    assert.equal(await evaluate(example(panel) + '.textContent'), code)
    await evaluate('window.lastCopy = null')
    await click(panel + ' .example-code .code-head button')
    assert.equal(await evaluate('window.lastCopy'), code)
    await waitFor(`['Copied','已复制'].includes(${q(panel + ' .example-code [role=status]')}?.textContent.trim())`)
  }
  try {
    if (mobile) {
      await tab.goto(url + '/en/components/select')
      await waitFor(q('.docs-primary [role=combobox]'))
      assert.ok(await evaluate('document.documentElement.classList.contains("dark")'))
      const [x, y] = await evaluate(`(() => {
        const target = ${q(primary + codeTab)}
        target.scrollIntoView({block:'center',behavior:'instant'})
        const box = target.getBoundingClientRect()
        return [box.x + box.width / 2, box.y + box.height / 2]
      })()`)
      await tab.touch('touchStart', x, y)
      await tab.touch('touchEnd')
      await copy(expected('select', true))
      await click(primary + previewTab)
      await waitFor(q('.docs-primary [role=combobox]') + '?.getClientRects().length')
      await checkHeader(tab)
      await checkMobileCheckbox(tab)
      await clean()
      console.log('Dark touch preview, code and copy OK')
      return
    }
    await tab.goto(url + '/?outer=1&same=out#/components/button?same=in#usage')
    await waitFor(q('.docs-primary button[aria-pressed]'))
    await waitFor('scrollY > 0 && document.querySelector("#usage").getBoundingClientRect().top < innerHeight')
    assert.equal(await evaluate('location.pathname + location.search + location.hash'), '/components/button?same=in&outer=1#usage')
    assert.equal(await evaluate('document.title'), 'GlassButton · Vue 3 玻璃按钮 | LiquidGlass-Vue')
    await changeLanguage('en')
    assert.equal(await evaluate('location.pathname + location.search + location.hash'), '/en/components/button?same=in&outer=1#usage')
    assert.equal(await evaluate('document.title'), 'GlassButton · Vue 3 Liquid Glass Button | LiquidGlass-Vue')
    await click('.docs-primary button[aria-pressed]')
    await waitFor(q('.docs-primary button[aria-pressed=true]'))
    await evaluate(q(primary + previewTab) + '.focus()')
    for (const type of ['rawKeyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: 'End', code: 'End', windowsVirtualKeyCode: 35 })
    await waitFor('document.activeElement === ' + q(primary + codeTab))
    await copy(expected('button', true))
    await changeLanguage('zh-CN')
    assert.equal(await evaluate('document.title'), 'GlassButton · Vue 3 玻璃按钮 | LiquidGlass-Vue')
    await copy(expected('button', false))
    await changeLanguage('en')
    await click(primary + previewTab)
    await waitFor(q('.docs-primary button[aria-pressed=false]') + '?.getClientRects().length')
    await evaluate(`[...document.querySelectorAll('.docs-primary .example-surface [role=radio]')].find(el => el.textContent.trim() === 'Liquid').click()`)
    await click(primary + codeTab)
    await copy(expected('button', true, 'liquid'))
    console.log('Old links, keyboard, language, surface and SFC copy OK')

    // Hold the first variant's source while navigating away. The preview is
    // already present, so no preview request can be mistaken for the source.
    await waitFor(q('#examples .demo-content dl'))
    let pending
    if (!eager) {
      on('Fetch.requestPaused', e => { pending = e.requestId })
      await send('Fetch.enable', { patterns: [{ urlPattern: '*button-variants*.js*', requestStage: 'Request' }] })
    }
    await click(variant + codeTab)
    if (!eager) {
      for (let i = 0; i < 100 && !pending; i++) await sleep(50)
      assert.ok(pending, 'Expected a lazy Button variant source request')
      assert.equal(await evaluate(`Boolean(${example(variant)}?.textContent)`), false)
    }
    await link('/components/select')
    await waitFor(q('.docs-primary [data-stage=select] [role=combobox]'))
    assert.equal(await evaluate('document.title'), 'GlassSelect · Vue 3 Liquid Glass Select | LiquidGlass-Vue')
    await click('.docs-primary .example-quick-switch [role=switch]')
    await waitFor(q('.docs-primary .example-quick-switch [role=switch][aria-checked=true]'))
    await click(primary + codeTab)
    await copy(expected('select', true, 'hybrid', true))
    if (pending) {
      await send('Fetch.continueRequest', { requestId: pending })
      await send('Fetch.disable')
      await waitFor(`performance.getEntriesByType('resource').filter(r=>r.name.includes('button-variants') && r.name.endsWith('.js')).length >= 2`)
    }
    await click(variant + codeTab)
    await copy(expected('select-variants', true), variant)
    await copy(expected('select', true, 'hybrid', true))
    await link('/components/button')
    await waitFor(q('#examples .demo-content dl'))
    await click(variant + codeTab)
    await copy(expected('button-variants', true), variant)
    await clean()
    console.log('Rapid navigation, independent examples, quick setting and restored variant OK')

    for (const [path, selector] of [
      ['/en/', '#hero-title'], ['/en/guide/faq', '.technical-guide h1'],
      ['/guide/vue-liquid-glass', '.technical-guide pre code'], ['/en/components/button', '.docs-primary button'],
      ['/guide', '.guide #usage pre code'], ['/guide/introduction', '.introduction h1'],
      ['/guide/ai', '.agent-prompt pre code'], ['/guide/changelog', '.changelog-title h1'],
      ['/perf', '.perf-page h1'], ['/playground', '.playground h1'],
      ['/', '#hero-title'], ['/components', '.component-catalog #catalog-title'],
    ]) {
      await tab.goto(url + path)
      await waitFor(q('#app[data-v-app] ' + selector))
      assert.equal(await evaluate('location.pathname'), path)
      assert.equal(await evaluate('document.documentElement.lang'), path.startsWith('/en/') ? 'en' : 'zh-CN')
      assert.equal(await evaluate('document.querySelector("link[rel=canonical]").href'), 'https://www.liquidglass-vue.cn' + path)
      assert.equal(await evaluate('JSON.parse(document.querySelector("script[type=\\"application/ld+json\\"]").textContent)["@graph"][1].url'), 'https://www.liquidglass-vue.cn' + path)
      await clean()
      if (path === '/guide') {
        await send('Page.reload', { ignoreCache: true })
        await waitFor(`performance.getEntriesByType('navigation')[0]?.type === 'reload' && ${q('#app[data-v-app] ' + selector)}`)
        await clean()
      }
    }
    console.log('Direct route loads, guide refresh, console and WebGL OK')
  } catch (error) {
    if (errors.length) console.error(errors)
    throw error
  } finally {
    await tab.close()
  }
}

// Isolate intentional network failures from the clean console checks above.
async function checkRecovery(browser) {
  const { goto, evaluate, on, send, waitFor, close } = await openTab(browser, { phone: PHONE })
  await send('Network.setBlockedURLs', { urls: ['*v.akalan.dev*', '*api.github.com*', '*api.open-meteo.com*'] })
  try {
    // Keep the available preview usable if the code chunk fails.
    await goto(url + '/components/button')
    await waitFor(q('.docs-primary button[aria-pressed]'))
    on('Fetch.requestPaused', e => send('Fetch.failRequest', { requestId: e.requestId, errorReason: 'Failed' }))
    await send('Fetch.enable', { patterns: [{ urlPattern: '*/assets/button-*.js' }] })
    await evaluate(q(primary + codeTab) + '.click()')
    await waitFor(q('.docs-primary .example-loading button'))
    assert.equal(await evaluate(q('.docs-primary .example-code .code-head button')), null)
    await evaluate(q(primary + previewTab) + '.click()')
    await evaluate(q('.docs-primary button[aria-pressed]') + '.click()')
    await waitFor(q('.docs-primary button[aria-pressed=true]'))
    await send('Fetch.disable')
    await evaluate(q(primary + codeTab) + '.click()')
    await evaluate(q('.docs-primary .example-loading button') + '.click()')
    await waitFor(`performance.getEntriesByType('navigation')[0]?.type === 'reload' && ${q('.docs-primary button[aria-pressed=false]')}`)
    await evaluate(q(primary + codeTab) + '.click()')
    await waitFor(example() + '?.textContent.includes("GlassButton")')

    await send('Fetch.enable', { patterns: [{ urlPattern: '*/assets/PerfView-*.js' }] })
    await goto(url + '/perf')
    await waitFor(q('#app > button'))
    await send('Fetch.disable')
    await evaluate(q('#app > button') + '.click()')
    await waitFor(q('#app[data-v-app] .perf-page h1'))
    console.log('Source and initial route load failures recover on reload')
  } finally {
    await close()
  }
}

const browser = await launch()
try {
  for (const mobile of [false, true]) await check(browser, mobile)
  if (!eager) await checkRecovery(browser)
} finally {
  await browser.close()
}
