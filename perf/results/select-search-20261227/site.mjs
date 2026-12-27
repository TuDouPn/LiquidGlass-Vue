// Run against the final website including the new examples.
import assert from 'node:assert/strict'
import { launch, openTab, DESKTOP, PHONE, sleep } from '../../lib/cdp.mjs'

const url = process.argv[2] ?? 'http://127.0.0.1:5222'
const browser = await launch()
try {
  for (const mobile of [false, true]) {
    const tab = await openTab(browser, {
      phone: mobile ? {...PHONE, dpr:2} : DESKTOP,
      inject: mobile ? ["localStorage.setItem('liquidglass-vue-language','zh-CN');localStorage.setItem('liquidglass-vue-theme','dark')"] : [],
    })
    const errors = []
    const { evaluate, waitFor, send, touch, on } = tab
    on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.exception?.description ?? e.exceptionDetails.text))
    on('Runtime.consoleAPICalled', e => {
      if (['error','warning'].includes(e.type)) errors.push(e.args.map(a=>a.value ?? a.description))
    })
    await send('Network.setBlockedURLs',{urls:['*v.akalan.dev*','*api.github.com*']})
    await tab.goto(url+'/components/select#examples')
    await waitFor('document.querySelectorAll("#examples [data-slot=select-trigger]").length===2')
    await evaluate(`window.triggers=[...document.querySelectorAll('#examples [data-slot=select-trigger]')]
      window.rows=()=>[...document.querySelectorAll('[role=option]')].filter(r=>r.getClientRects().length)
      window.frequency=()=>new FormData(triggers[1].closest('form')).get('frequency')
      true`)
    assert.equal(await evaluate('document.documentElement.lang'),mobile?'zh-CN':'en')
    assert.equal(await evaluate('document.documentElement.classList.contains("dark")'),mobile)
    async function key(key, code) {
      for(const type of ['rawKeyDown','keyUp']) await send('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:code})
    }
    async function tap(expr) {
      const [x,y]=await evaluate('(()=>{const r=('+expr+').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()')
      await touch('touchStart',x,y)
      await touch('touchEnd')
    }
    async function open(i) {
      const el='triggers['+i+']'
      await evaluate(el+'.scrollIntoView({block:"center",behavior:"instant"})')
      await sleep(350)
      if(mobile) await tap(el)
      else {
        await evaluate(el+'.focus()')
        await key('ArrowDown',40)
      }
      await waitFor('rows().length===3',4000)
      await sleep(500)
    }
    await open(0)
    for (const [query,label] of mobile ? [['设备','跟随系统'],['qianse','浅色']] : [['device','System'],['day','Light']]) {
      await evaluate('(()=>{const f=document.querySelector("[data-glass-popup] input");f.focus();f.select()})()')
      await send('Input.insertText',{text:query})
      await waitFor('rows().length===1 && rows()[0].ariaLabel==='+JSON.stringify(label),3500)
    }
    if(mobile) { await sleep(350); await tap('rows()[0]') }
    else { await key('ArrowDown',40); await key('Enter',13) }
    await waitFor('triggers[0].textContent.trim()==='+JSON.stringify(mobile?'浅色':'Light'),4000)
    await sleep(500)
    assert.equal(await evaluate('frequency()'),'weekly')
    await open(1)
    assert.equal(await evaluate('rows()[1].ariaSelected'),'true')
    if(mobile) await tap('rows()[2]')
    else { await key('End',35); await key('Enter',13) }
    await waitFor('frequency()==="monthly"',4000)
    await sleep(550)
    const reset='document.querySelector("#examples button[type=reset]")'
    if (mobile) await tap(reset)
    else await evaluate(reset+'.click()')
    await waitFor('frequency()==="weekly"',3000)
    assert.equal(await evaluate('triggers[1].textContent.trim()'),mobile?'每周':'Weekly')
    assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'))
    await evaluate(`document.querySelectorAll('#examples [id$="-tab-code"]')[1].click()`)
    await waitFor(`document.querySelector('#examples .docs-example:last-of-type code')?.textContent.includes('default-value')`,4500)
    assert.ok(await evaluate('document.querySelector("#api").innerText.includes("keywords")'))
    assert.deepEqual(errors,[])
    console.log(mobile ? 'ZH dark touch' : 'EN light keyboard', 'subtitle, alias, uncontrolled form, reset and example code OK')
    await tab.close()
  }
} finally { await browser.close() }
