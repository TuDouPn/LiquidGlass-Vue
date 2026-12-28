// Control the order of notifications, leaving the actual site and canvas rendering intact.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { launch, openTab, PHONE, sleep } from '../lib/cdp.mjs'

const pages = {
  badge: '.docs-primary span[data-glass-host]:has([data-glass-marquee])',
  'thinking-orbs': '.docs-primary .orb-demo > .glass-thinking-orbs > canvas.glass-thinking-particles',
}

function inject(selector) {
  window.IntersectionObserver = class extends IntersectionObserver {
    constructor(cb, options) {
      super((entries, observer) => {
        const last = entries.at(-1)
        if (!last.target.matches(selector) || !last.isIntersecting) return cb(entries, observer)
        window.canvas = last.target instanceof HTMLCanvasElement ? last.target : last.target.querySelector('canvas')
        window.batch = (...states) => cb(states.map(isIntersecting => ({ target: last.target, isIntersecting })), observer)
        window.batch(false, true)
      }, options)
    }
  }
}

async function check(browser, url, slug, selector) {
  const tab = await openTab(browser, { phone: { ...PHONE, dpr: 2 }, inject: ['(' + inject + ')(' + JSON.stringify(selector) + ')'] })
  const errors = []
  tab.on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.text))
  tab.on('Runtime.consoleAPICalled', e => { if (e.type === 'error') errors.push(e.args[0].value) })
  try {
    await tab.goto(url + '/components/' + slug)
    const element = 'document.querySelector(' + JSON.stringify(selector) + ')'
    await tab.waitFor('!!' + element, 5000)
    await tab.evaluate(element + ".scrollIntoView({block:'center',behavior:'instant'})")
    await tab.waitFor('!!window.batch', 5000)
    const changed = async states => {
      await tab.evaluate('batch(' + states + ')')
      await sleep(600)
      await tab.evaluate('window.before = canvas.toDataURL()')
      await sleep(300)
      return tab.evaluate('window.before !== canvas.toDataURL()')
    }
    await sleep(1000)
    return { enter: await changed('false,true'), leave: await changed('true,false'), resume: await changed('true'), errors }
  } finally { await tab.close() }
}

const browser = await launch()
const results = {}
try {
  for (const [slug, selector] of Object.entries(pages)) {
    for (const side of ['a', 'b']) {
      const url = side === 'a' ? 'http://127.0.0.1:5221' : 'http://127.0.0.1:5222'
      const result = await check(browser, url, slug, selector)
      console.log(slug, side, result)
      assert.deepEqual(result, { enter: side === 'b', leave: side === 'a', resume: true, errors: [] })
      results[slug] ??= {}
      results[slug][side] = result
    }
  }
  if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(results, null, 2) + '\n')
} finally { await browser.close() }
