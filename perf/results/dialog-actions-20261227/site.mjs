import assert from 'node:assert/strict'
import { launch, openTab, PHONE, DESKTOP, sleep } from '../../lib/cdp.mjs'
const url = process.argv[2] || 'http://127.0.0.1:5173'
const browser = await launch()
try {
  for (const mobile of [false,true]) {
    const errors=[]
    const tab=await openTab(browser,{
      phone:mobile?{...PHONE,width:320,dpr:2}:DESKTOP,
      inject:mobile?["localStorage.setItem('liquidglass-vue-language','zh-CN');localStorage.setItem('liquidglass-vue-theme','dark')"]:[],
    })
    const { send, evaluate, waitFor, on }=tab
    on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.exception?.description ?? e.exceptionDetails.text))
    on('Runtime.consoleAPICalled',e=>{
      if(['error','warning'].includes(e.type)) errors.push(e.args.map(a=>a.value ?? a.description))
    })
    await send('Network.setBlockedURLs',{urls:['*v.akalan.dev*','*api.github.com*']})
    await tab.goto(url+'/components/dialog#examples')
    await waitFor('document.querySelectorAll("#examples .demo-content button").length===2')
    await evaluate(`window.launchers=[...document.querySelectorAll('#examples .demo-content button')];
      window.dialog=()=>document.querySelector('[role=dialog],[role=alertdialog]');
      window.actions=()=>[...dialog().querySelectorAll('.glass-dialog-footer button')];
      window.confirmButton=()=>actions().at(-1);
      window.text=()=>dialog().querySelector('input');
      launchers[0].scrollIntoView({block:'center',behavior:'instant'})`)
    await sleep(450)
    assert.equal(await evaluate('document.documentElement.lang'),mobile?'zh-CN':'en')
    assert.equal(await evaluate('document.documentElement.classList.contains("dark")'), mobile)
    async function activate(expr) {
      if(mobile) {
        const [x,y]=await evaluate('(()=>{const b='+expr+'.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()')
        await tab.touch('touchStart',x,y)
        await tab.touch('touchEnd')
      } else {
        await evaluate(expr+'.focus()')
        for (const type of ['keyDown','keyUp']) await send('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',text:type==='keyDown'?'\r':'',windowsVirtualKeyCode:13})
      }
    }
    async function open(i) {
      await activate('launchers['+i+']')
      await waitFor('dialog() && actions().length>0',3500)
      await sleep(750)
      assert.ok(await evaluate('actions().every(b=>b.scrollWidth<=b.clientWidth+1 && b.getBoundingClientRect().right<=innerWidth)'))
    }
    await open(0)
    assert.equal(await evaluate('actions()[0].offsetTop!==actions()[1].offsetTop'),mobile)
    await activate('confirmButton()')
    await waitFor('confirmButton().ariaBusy==="true" && text().readOnly',1500)
    await waitFor('dialog().querySelector("[role=alert]") && !text().readOnly',3000)
    await evaluate('text().focus()')
    await send('Input.insertText',{text:'Version 1'})
    await activate('confirmButton()')
    await waitFor('!dialog() && document.querySelector("#examples [role=status]")',3500)
    if(!mobile) assert.ok(await evaluate('document.activeElement===launchers[0]'))
    await open(1)
    assert.equal(await evaluate('dialog().role'),'alertdialog')
    assert.ok(await evaluate('actions().length===3 && confirmButton().offsetTop<actions()[1].offsetTop && actions()[1].offsetTop<actions()[0].offsetTop'))
    await activate('actions()[1]')
    await waitFor('!dialog()',3000)
    await open(0)
    assert.equal(await evaluate('text().value'),'')
    await activate('actions()[0]')
    await waitFor('!dialog()',3000)
    await evaluate(`document.querySelector('#examples [id$="-tab-code"]').click()`)
    await waitFor('document.querySelector("#examples code")?.textContent.includes("GlassDialogFooter")')
    assert.ok(await evaluate('document.querySelector("#api").innerText.includes("confirmAction") && document.querySelector("#changelog").innerText.includes("GlassDialogClose")'))
    assert.deepEqual(errors,[])
    await tab.close()
    console.log(mobile?'ZH dark 320px touch':'EN light desktop keyboard','failure, retry, alert discard, code and docs OK')
  }
} finally { await browser.close() }
