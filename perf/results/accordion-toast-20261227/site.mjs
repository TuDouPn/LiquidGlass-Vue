import assert from 'node:assert/strict'
import { launch, openTab, PHONE, DESKTOP, sleep } from '../../lib/cdp.mjs'

const origin=process.argv[2] || 'http://127.0.0.1:5173'
const browser=await launch()
try {
  for (const mobile of [false,true]) {
    const tab=await openTab(browser,{
      phone:mobile?{...PHONE,dpr:2}:DESKTOP,
      inject:mobile?["localStorage.setItem('liquidglass-vue-language','zh-CN');localStorage.setItem('liquidglass-vue-theme','dark')"]:[],
    })
    const errors=[]
    const {send, evaluate, on, waitFor}=tab
    on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.exception?.description ?? e.exceptionDetails.text))
    on('Runtime.consoleAPICalled',e=>{
      if(['error','warning'].includes(e.type)) errors.push(e.args.map(a=>a.value ?? a.description))
    })
    await send('Network.setBlockedURLs',{urls:['*v.akalan.dev*','*api.github.com*']})
    if (mobile) await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
    async function key(key,code) {
      for (const type of ['keyDown','keyUp']) await send('Input.dispatchKeyEvent',{
        type,key,code:key,windowsVirtualKeyCode:code,text:type==='keyDown' && key==='Enter'?'\r':'',
      })
    }
    async function click(expr,center=false) {
      if (center) {
        await evaluate(expr+'.scrollIntoView({block:"center",behavior:"instant"})')
        await sleep(250)
      }
      const [x,y]=await evaluate('(()=>{const b=('+expr+').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()')
      if (mobile) {
        await tab.touch('touchStart',x,y)
        await tab.touch('touchEnd')
      } else {
        await tab.mouse('mousePressed',x,y)
        await tab.mouse('mouseReleased',x,y)
      }
    }
    async function language(lang) {
      await click('document.querySelector(".header-language")')
      const item=`document.querySelector('.language-menu [lang="${lang}"]')`
      await waitFor(item,3000)
      await sleep(200)
      await click(item)
      await waitFor('document.documentElement.lang==='+JSON.stringify(lang),3000)
      await sleep(350)
    }
    await tab.goto(origin+'/components/accordion')
    await waitFor('document.querySelector(".docs-primary [data-glass-accordion-control]")')
    await evaluate(`window.controls=[...document.querySelectorAll('.docs-primary [data-glass-accordion-control]')];
      window.headings=[...document.querySelectorAll('.docs-primary [aria-expanded][data-slot=accordion-trigger]')];
      window.answer=()=>document.querySelector('.docs-primary [data-glass-accordion-panel][data-open]');true`)
    assert.equal(await evaluate('document.documentElement.classList.contains("dark")'),mobile)
    const en=['Previous item','Next item','Close answer'],zh=['上一项','下一项','关闭回答']
    assert.deepEqual(await evaluate('controls.map(c=>c.ariaLabel)'),mobile?zh:en)
    if (mobile) await click('headings[0]',true)
    else {
      await evaluate('headings[0].scrollIntoView({block:"center",behavior:"instant"});headings[0].focus()')
      await key('Enter',13)
    }
    await waitFor('answer() && headings[0].ariaExpanded==="true"',3000)
    await sleep(600)
    await language(mobile?'en':'zh-CN')
    assert.ok(await evaluate('controls.every(c=>c.isConnected) && answer() && headings[0].ariaExpanded==="true"'))
    assert.deepEqual(await evaluate('controls.map(c=>c.ariaLabel)'),mobile?en:zh)
    assert.ok(await evaluate('answer().textContent.includes('+JSON.stringify(mobile?'business days':'工作日')+')'))
    await click('controls[1]')
    await waitFor('headings[1].ariaExpanded==="true"',3000)
    await sleep(550)
    await click('controls[2]')
    try {
      await waitFor('!answer() && document.activeElement===headings[1]',3000)
    } catch (error) {
      console.error(await evaluate(`({
        focus:document.activeElement.outerHTML.slice(0,130),
        open:headings.map(h=>h.ariaExpanded),
        visible:headings.map(h=>getComputedStyle(h).visibility),
        controls:controls.map(c=>{const r=c.getBoundingClientRect();return [r.x,r.y,r.width,r.height,document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML.slice(0,110)]})
      })`))
      throw error
    }
    await waitFor('document.querySelector("#api")?.innerText.includes("GlassAccordionLabels")')
    console.log(mobile?'Mobile':'Desktop','accordion switches language in place, navigates and restores focus')
    await tab.goto(origin+'/components/toast')
    await waitFor('document.querySelector(".docs-primary .demo-content button")')
    await evaluate(`window.show=document.querySelector('.docs-primary .demo-content button');
      window.messages=()=>[...document.querySelectorAll('[data-glass-toast]:not([data-ending-style])')];true`)
    await click('show',true)
    await waitFor('messages().length===1')
    await evaluate(`window.first=messages()[0];window.region=first.closest('[data-slot=toast-region]');
      window.closeToast=()=>first.querySelector('[data-slot=toast-close]');true`)
    await waitFor('region.ariaLabel==='+JSON.stringify(mobile?'归档通知':'Archive notifications'))
    assert.equal(await evaluate('closeToast().ariaLabel'),mobile?'关闭通知':'Dismiss notification')
    await language(mobile?'en':'zh-CN')
    assert.ok(await evaluate('first.isConnected && messages()[0]===first'))
    assert.equal(await evaluate('region.ariaLabel'),mobile?'Archive notifications':'归档通知')
    assert.equal(await evaluate('closeToast().ariaLabel'),mobile?'Dismiss notification':'关闭通知')
    if (mobile) await click('closeToast()')
    else {
      await key('F6',117)
      await waitFor('document.activeElement===first',2000)
      await key('Escape',27)
    }
    await waitFor('!messages().length',2500)
    await waitFor('document.querySelector("#api")?.innerText.includes("pendingAnnouncement")')
    await click('document.querySelector("#examples .demo-content button")',true)
    await waitFor('messages().length===1 && messages()[0].closest("[role=region]").getAttribute("aria-keyshortcuts")==="F8"')
    await key('F8',119)
    await waitFor('document.activeElement===messages()[0]',2500)
    await key('Escape',27)
    await waitFor('!messages().length',2500)
    assert.deepEqual(errors,[])
    console.log(mobile?'Mobile':'Desktop','toast names update on a live queue, dismiss, F6/F8 routing and docs OK')
    await tab.close()
  }
} finally { await browser.close() }
