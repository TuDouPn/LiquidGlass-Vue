import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { launch, openTab, PHONE, DESKTOP, sleep } from '../../lib/cdp.mjs'
const url=process.argv[2] || 'http://127.0.0.1:5173'
const browser=await launch()
try {
  for (const mobile of [false,true]) {
    const errors=[]
    const tab=await openTab(browser,{phone:mobile?{...PHONE,dpr:2}:DESKTOP, inject:[
      mobile?"localStorage.setItem('liquidglass-vue-language','zh-CN');localStorage.setItem('liquidglass-vue-theme','dark')":'',
      `window.ctxs=[];const get=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(name,...args){
        const v=get.call(this,name,...args);if(name==='webgl2'&&v&&!ctxs.includes(v))ctxs.push(v);return v}`,
    ]})
    const {send,on,evaluate}=tab
    async function waitFor(expr) {
      try {await tab.waitFor(expr,6500)}
      catch(error){
        console.log(mobile,errors,await evaluate(`({active:document.activeElement?.outerHTML.slice(0,220),
          pages:[...document.querySelectorAll('[aria-selected=true]')].map(b=>b.dataset.carouselPage),
          toggle:window.toggle?.outerHTML.slice(0,260),strength:window.strength?.outerHTML.slice(0,300)})`))
        throw error
      }
    }
    on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.exception?.description??e.exceptionDetails.text))
    on('Runtime.consoleAPICalled',e=>{if(['error','warning'].includes(e.type)) errors.push(e.args.map(a=>a.value??a.description))})
    await send('Network.setBlockedURLs',{urls:['*v.akalan.dev*','*api.github.com*']})
    await tab.goto(url+'/components/carousel')
    await waitFor('document.querySelector("#examples .edge-controls [role=switch]")')
    await evaluate(`window.main=document.querySelector('.docs-primary .glass-carousel')
      window.reel=document.querySelector('#examples .glass-carousel')
      window.toggle=document.querySelector('#examples .edge-controls [role=switch]')
      window.strength=document.querySelector('#examples .edge-controls [role=slider],#examples input[type=range]')
      window.pageOf=c=>c.querySelector('[data-carousel-page][aria-selected=true]')?.dataset.carouselPage
      window.ready=c=>!!c.querySelector('[data-glass-bent]')&&[...c.querySelectorAll('.glass-carousel-edge')].filter(e=>e.width&&e.height&&e.getContext('2d').getImageData(0,0,e.width,e.height).data.some((v,i)=>i%4===3&&v)).length===2
      main.scrollIntoView({block:'center',behavior:'instant'})`)
    await waitFor('ready(main) && pageOf(main)==="2"')
    await sleep(700)
    assert.equal(await evaluate('document.documentElement.lang'),mobile?'zh-CN':'en')
    assert.equal(await evaluate('document.documentElement.classList.contains("dark")'),mobile)
    async function key(target,key,code) {
      await evaluate(target+'.focus()')
      for(const type of ['keyDown','keyUp']) await send('Input.dispatchKeyEvent',{type,key,code:code===32?'Space':key,windowsVirtualKeyCode:code,text:type==='keyDown'?(code===32?' ':code===13?'\r':''):''})
    }
    async function tap(target) {
      if(!mobile) return target==='toggle'?key(target,' ',32):key(target,'Enter',13)
      const [x,y]=await evaluate('(()=>{let r='+target+'.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()')
      await tab.touch('touchStart',x,y)
      await tab.touch('touchEnd')
    }
    const active='main.querySelector(".glass-carousel-viewport")'
    const next='main.querySelector(".glass-carousel-arrow.is-next")'
    const play='main.querySelector(".glass-carousel-play")'
    if(!mobile) await key(active,'ArrowRight',39)
    else await tap(next)
    await waitFor('pageOf(main)==="3"')
    await sleep(850)
    for (const n of [4,1]){
      await tap(next)
      await waitFor('pageOf(main)==="'+n+'"')
      await sleep(850)
    }
    const label=await evaluate(play+'.ariaLabel')
    await tap(play)
    await waitFor(play+'.ariaLabel!=='+JSON.stringify(label))
    await tap(play)
    await waitFor(play+'.ariaLabel==='+JSON.stringify(label))
    await evaluate('reel.parentElement.scrollIntoView({block:"center",behavior:"instant"})')
    await waitFor('ready(reel)')
    await sleep(850)
    if(mobile && process.argv.includes('--record')){
      const shot=await send('Page.captureScreenshot',{format:'png'})
      writeFileSync(new URL('vertical.png',import.meta.url),Buffer.from(shot.data,'base64'))
    }
    if(mobile) await tap('reel.querySelector(".glass-carousel-arrow.is-next")')
    else await key('reel.querySelector(".glass-carousel-viewport")','ArrowDown',40)
    await waitFor('pageOf(reel)==="3"')
    await sleep(800)
    await tap('toggle')
    await waitFor('!reel.querySelector(".glass-carousel-edge")')
    await tap('toggle')
    await waitFor('ready(reel)')
    await key('strength','ArrowRight',39)
    await waitFor('Number(strength.ariaValueNow??strength.value)===61 && ready(reel)')
    assert.deepEqual(await evaluate('ctxs.filter(c=>!c.isContextLost()).map(c=>c.getError()).filter(Boolean)'),[])
    await evaluate(`document.querySelector('#examples [id$="-tab-code"]').click()`)
    await waitFor('document.querySelector("#examples code")?.textContent.includes("split")')
    assert.ok(await evaluate('document.querySelector("#api").innerText.includes("swellReach") && document.querySelector("#changelog").innerText.includes("WebGL")'))
    assert.deepEqual(errors,[])
    console.log(mobile?'ZH dark touch':'EN light desktop keyboard','both axes, play/pause, wrap, toggle, strength, source and docs OK')
    await tab.close()
  }
}finally{await browser.close()}
