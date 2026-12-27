// Test the public Select examples in a production preview.
import assert from 'node:assert/strict'
import { DESKTOP, PHONE, launch, openTab, sleep } from '../../lib/cdp.mjs'

const origin = process.argv[2] || 'http://127.0.0.1:5222'
const browser = await launch()
try {
  for (const mobile of [false, true]) {
    const tab = await openTab(browser, {
      phone: mobile ? { ...PHONE, dpr: 2 } : DESKTOP,
      inject: mobile ? ["localStorage.setItem('liquidglass-vue-language','zh-CN')", "localStorage.setItem('liquidglass-vue-theme','dark')"] : [],
    })
    const { send, evaluate, waitFor, on } = tab
    const errors = []
    on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.text))
    on('Runtime.consoleAPICalled', e => { if (e.type === 'error' || e.type === 'warning') errors.push(e.args.map(a => a.value ?? a.description)) })
    await send('Network.setBlockedURLs', { urls: ['*v.akalan.dev*', '*api.github.com*'] })
    await tab.goto(origin + '/components/select#examples')
    const trigger = 'document.querySelector("#examples [role=combobox]")'
    const panel = 'document.querySelector("[data-glass-popup]")'
    const options = '[...document.querySelectorAll("[role=option]")].filter(el=>el.getClientRects().length)'
    const input = 'document.querySelector("[data-glass-popup] input")'
    const key = async (key, code) => {
      for (const type of ['rawKeyDown','keyUp']) await send('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: code })
    }
    const tap = async expr => {
      const [x,y] = await evaluate('(()=>{const r=' + expr + '.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()')
      await tab.touch('touchStart', x, y)
      await tab.touch('touchEnd')
    }
    const type = async text => {
      await evaluate(input + '.focus();' + input + '.select()')
      await send('Input.insertText', { text })
    }
    const open = async () => {
      await waitFor(trigger)
      await evaluate(trigger + '.scrollIntoView({block:"center",behavior:"instant"})')
      await sleep(250)
      if (mobile) await tap(trigger)
      else {
        await evaluate(trigger + '.focus()')
        await key('ArrowDown', 40)
      }
      await waitFor(options + '.length===3', 4000)
      await sleep(550)
    }
    const labels = mobile ? ['跟随系统','浅色','深色'] : ['System','Light','Dark']
    await open()
    const rows = await evaluate(options + '.map(el=>[el.getAttribute("aria-label"),el.getAttribute("aria-disabled"),el.clientHeight,el.scrollHeight,!!el.querySelector("svg")])')
    console.log(mobile ? 'Touch' : 'Keyboard', rows)
    assert.deepEqual(rows.map(r=>r[0]), labels)
    assert.equal(rows[2][1], 'true')
    assert.ok(rows.every(r=>r[2]>=40 && r[3]<=r[2]+1 && r[4]))
    await evaluate(options + '[2].click()')
    assert.equal(await evaluate(trigger + '.getAttribute("aria-expanded")'), 'true')
    await type('zzz404')
    await waitFor(panel + '.innerText.includes("zzz404") && ' + options + '.length===0', 3000)
    await type(labels[1])
    await waitFor(options + '.length===1 && ' + options + '[0].getAttribute("aria-label")===' + JSON.stringify(labels[1]), 3000)
    if (mobile) {
      await sleep(400)
      await tap(options + '[0]')
    } else {
      await key('ArrowDown',40)
      await key('Enter',13)
    }
    await waitFor(trigger + '.textContent.trim()===' + JSON.stringify(labels[1]), 3500)
    await sleep(500)
    await open()
    assert.equal(await evaluate(options + '[1].getAttribute("aria-selected")'), 'true')
    assert.ok(await evaluate(options + '[1].querySelector("svg.text-blue-500")!==null'))
    await key('Escape',27)
    await sleep(500)
    await evaluate('document.querySelector("#examples .demo-content button[aria-label]:not([role=combobox])").click()')
    await waitFor('document.activeElement===' + trigger + ' && !' + trigger + '.textContent.includes(' + JSON.stringify(labels[1]) + ')', 2500)
    await evaluate('document.querySelector("#examples [id$=\\"-tab-code\\"]").click()')
    await waitFor('document.querySelector("#examples code")?.textContent.includes("#empty")', 4000)
    const code = await evaluate('document.querySelector("#examples code").textContent')
    assert.ok(code.includes('#option') && code.includes(labels[1]) && !code.includes("from '../locale'"))
    assert.deepEqual(errors, [])
    await tab.close()
    console.log('Selection, disabled item, empty state, reopen, clear, focus, localized code OK')
  }
} finally {
  await browser.close()
}
