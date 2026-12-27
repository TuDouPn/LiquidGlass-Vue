// node check.mjs fixture|site [origin] against the candidate production build.
import assert from 'node:assert/strict'
import { launch, openTab, DESKTOP, PHONE } from '../../lib/cdp.mjs'

const [mode, origin = 'http://127.0.0.1:5222'] = process.argv.slice(2)
const site = mode === 'site'
assert.ok(site || mode === 'fixture')
const browser = await launch()
try {
  for (const mobile of [false, true]) {
    const errors = []
    const tab = await openTab(browser, {
      phone: mobile ? { ...PHONE, dpr: 2 } : DESKTOP,
      inject: mobile ? [`localStorage.setItem('liquidglass-vue-language','zh-CN');localStorage.setItem('liquidglass-vue-theme','dark')`] : [],
    })
    const { evaluate, waitFor, send, on, touch } = tab
    on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.exception?.description ?? e.exceptionDetails.text))
    on('Runtime.consoleAPICalled', e => {
      if (['warning', 'error'].includes(e.type)) errors.push(e.args.map(a => a.value ?? a.description))
    })
    await send('Network.setBlockedURLs', { urls: ['*v.akalan.dev*', '*api.github.com*', '*api.open-meteo.com*'] })
    if (mobile) await send('Emulation.setEmulatedMedia', {features: [{name:'prefers-reduced-motion', value:'reduce'}]})
    await tab.goto(origin + '/components/tab-bar' + (site ? '#examples' : ''))
    await waitFor('document.querySelectorAll("nav.glass-tab-bar [role=tab]").length === 4')
    await evaluate(`window.tabs = () => [...document.querySelectorAll("nav.glass-tab-bar [role=tab]")];
      window.panels = () => tabs().map(t => document.getElementById(t.getAttribute('aria-controls')));
      window.active = () => panels().findIndex(p => !p.hidden);
      window.input = i => panels()[i].querySelector('input');
      window.choose = i => tabs()[i].click(); true`)
    async function check(i) {
      await waitFor('active() === ' + i, 4000)
      assert.ok(await evaluate(`tabs().every((t,n) => {
        const p = panels()[n]
        return p.getAttribute('aria-labelledby') === t.id && p.role === 'tabpanel' &&
          t.ariaSelected === String(n === ${i}) && !!p.getClientRects().length === (n === ${i})
      })`))
    }
    async function key(key, code) {
      const text = key === 'Enter' ? '\r' : key === ' ' ? ' ' : ''
      for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent',
        { type, key, text: type === 'keyDown' ? text : '', code: key === ' ' ? 'Space' : key, windowsVirtualKeyCode: code })
    }
    const point = i => evaluate(`(() => { const r = tabs()[${i}].getBoundingClientRect(); return [r.x+r.width/2,r.y+r.height/2] })()`)
    const start = site ? 0 : 1
    await check(start)
    if (site) {
      assert.equal(await evaluate('document.documentElement.lang'), mobile ? 'zh-CN' : 'en')
      assert.equal(await evaluate('document.documentElement.classList.contains("dark")'), mobile)
      assert.ok(await evaluate(`document.querySelector('#api').innerText.includes('keepMounted') &&
        document.querySelector('#changelog').innerText.includes('GlassTabBarPanel')`))
      await evaluate(`document.querySelector('.docs-primary .bar-item:nth-of-type(2)').click()`)
      await waitFor(`document.querySelectorAll('.songs .song').length === 5`)
      assert.ok(await evaluate(`!!document.querySelector('.docs-primary nav.glass-tab-bar [aria-current=page]')`))
    }
    await evaluate(`input(${start}).value = "retained"; tabs()[${start}].scrollIntoView({block:"center", behavior:"instant"})`)
    if (!site) {
      await evaluate(`panels().forEach(p => { p.style.height="65px"; p.style.overflow="auto" })
        input(1).style.marginBottom = "100px"; panels()[1].scrollTop=40`)
      assert.equal(await evaluate('panels()[1].scrollTop'), 40)
    }
    if (mobile) {
      const from = await point(start)
      const to = await point(2)
      await touch('touchStart', ...from)
      await touch('touchMove', ...to)
      await waitFor('tabs()[2].hasAttribute("data-active")', 3000)
      await check(start)
      await send('Input.dispatchTouchEvent', {type:'touchCancel',touchPoints:[]})
      await check(start)
      await touch('touchStart', ...from)
      await touch('touchMove', ...to)
      await touch('touchEnd')
    } else {
      await evaluate('tabs()['+start+'].focus()')
      await key('End', 35)
      await key('ArrowLeft', 37)
      assert.ok(await evaluate('document.activeElement === tabs()[2] && tabs()[2].tabIndex === 0'))
      await check(start)
      await key('Enter', 13)
    }
    await check(2)
    await evaluate('choose('+start+')')
    await check(start)
    assert.equal(await evaluate('input('+start+').value'), 'retained')
    if (!site) {
      assert.equal(await evaluate('panels()[1].scrollTop'), 40)
      await evaluate('options.accept=false; choose(3)')
      await check(1)
      await evaluate('options.value=null')
      await check(-1)
      await evaluate('options.controlled=false; options.items[0].disabled=true')
      await check(1)
      await evaluate('tabs()[2].focus()')
      await key('Home',36)
      assert.ok(await evaluate('tabs()[1] === document.activeElement'))
      await key('End',35)
      await key(' ',32)
      await check(3)
      await evaluate('options.items.reverse()')
      await check(0)
      await evaluate('options.items.shift()')
      await check(0)
      assert.equal(await evaluate('tabs()[0].textContent.trim()'), 'Month')
      await evaluate('options.keep=false')
      await waitFor('!input(1)')
      await evaluate('input(0).value="temporary"; choose(1)')
      await check(1)
      assert.equal(await evaluate('input(0)'), null)
      await evaluate('choose(0)')
      await check(0)
      assert.equal(await evaluate('input(0).value'), '')
      await evaluate('options.items.forEach(item=>item.disabled=true)')
      await check(-1)
    } else {
      await evaluate('choose(3)')
      await check(3)
      await evaluate('input(3).value="temporary"; choose(0)')
      await check(0)
      assert.equal(await evaluate('input(3)'), null)
      await evaluate('choose(3)')
      await check(3)
      assert.equal(await evaluate('input(3).value'), '')
      assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'))
      await evaluate(`document.querySelector('#examples .example-tabs button:last-child').click()`)
      await waitFor(`document.querySelector('#examples .example-code').textContent.includes('GlassTabBarPanel')`)
    }
    assert.deepEqual(errors, [])
    await tab.close()
    console.log(mode, mobile ? 'touch' : 'keyboard', 'OK')
  }
} finally { await browser.close() }
