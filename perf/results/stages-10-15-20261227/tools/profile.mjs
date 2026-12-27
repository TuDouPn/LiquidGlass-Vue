// Diagnostics only. The observers and individual API timings add overhead.
import assert from 'node:assert/strict'
import { writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { launch, openTab, PHONE, sleep } from '../../../lib/cdp.mjs'
import { pageOf, centre, perform } from '../../../kit/pages.mjs'

function instrument() {
  const events = [], frames = [], calls = [], tasks = [], markers = [], ctxs = new Set()
  const origins = new WeakMap()
  const mark = (key, extra) => markers.push([performance.now(), key, extra])
  for (const kind of ['long-animation-frame','longtask','paint','largest-contentful-paint']) {
    if (PerformanceObserver.supportedEntryTypes.includes(kind)) {
      new PerformanceObserver(list => {
        for(const e of list.getEntries()){
          if(kind === 'long-animation-frame')frames.push(e.toJSON())
          else tasks.push([e.startTime,e.duration,kind,e.name])
        }
      }).observe({type:kind,buffered:true})
    }
  }
  const observed = new Set()
  new MutationObserver(() => {
    for(const name of ['.hero-entrance [role=slider]', '.scene-controls[data-glass-ready]',
      '.component-catalog', '.orbit-grid [data-glass-host]', '.docs-primary [data-slot=slider-track]']){
      if(observed.has(name)||!document.querySelector(name)) continue
      observed.add(name)
      mark(name)
    }
  }).observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['data-glass-ready']})
  const canvas = HTMLCanvasElement.prototype
  const get = canvas.getContext
  canvas.getContext = function (name, ...args) {
    const t = performance.now()
    const c = get.call(this, name, ...args)
    if(name.startsWith('webgl')&&c){
      ctxs.add(c)
      mark(name,performance.now()-t)
    }
    return c
  }
  for(const [proto,list] of [[WebGL2RenderingContext.prototype,['getProgramParameter','getUniformLocation','getParameter','drawArrays','texImage2D','texSubImage2D','generateMipmap','linkProgram','useProgram']],
    [CanvasRenderingContext2D.prototype,['drawImage','getImageData','fillText']],[Element.prototype,['getBoundingClientRect','getClientRects']],[window,['getComputedStyle']]]) {
    for(const key of list){
      const fn=proto[key]
      proto[key]=function(...args) {
        if(key==='drawImage'&&this.canvas.width===1) {
          const src=args[0]
          origins.set(this.canvas, {node:src?.nodeName,width:src?.naturalWidth??src?.width,
            height:src?.naturalHeight??src?.height,owner:src?.className?.toString().slice(0,60)})
        }
        const start=performance.now()
        const result=fn.apply(this,args)
        const elapsed=performance.now()-start
        if (elapsed>=1.5) {
          const item=[start,key,elapsed]
          if (key==='drawImage'||key==='getImageData') {
            const src = key==='drawImage'?args[0]:this.canvas
            const name = src?.currentSrc?.split('/').pop()?.split('?')[0]
            item.push({
              tag:src?.nodeName,source:[src?.width,src?.height],dest:[this.canvas.width,this.canvas.height],origin:origins.get(src),
              name:name?.startsWith('data:')?'inline':name?.slice(-65),
              owner:src?.parentElement?.className?.toString().slice(0,80),args:args.slice(key==='drawImage'?1:0)
            })
            if(elapsed>24) item.push(new Error().stack)
          }
          calls.push(item)
        }
        if(key==='drawImage'&&this.canvas.isConnected&&this.canvas.closest('[data-slot=slider-track]')&&events.length){
          const e=events.at(-1)
          if(!e.copy && this.canvas.closest('.docs-primary')) e.copy=performance.now()
        }
        return result
      }
    }
  }
  for(const kind of ['pointerdown','pointermove','pointerup']){
    window.addEventListener(kind,e=>{
      if(!e.isTrusted)return
      const a={kind,stamp:e.timeStamp,capture:performance.now()}
      events.push(a)
      requestAnimationFrame(()=>{a.raf=performance.now()})
    },{capture:true,passive:true})
    window.addEventListener(kind,e=>{
      if(!e.isTrusted)return
      const a=events.at(-1)
      a.bubble=performance.now()
      queueMicrotask(()=>{a.after=performance.now()})
    },{passive:true})
  }
  window.profile=()=>({tasks,frames,calls,markers,events,gl:[...ctxs].map(c=>c.isContextLost()?'lost':c.getError()),
    controls:document.querySelectorAll('[data-glass-ready]').length,
    value:document.querySelector('.docs-primary [role=slider]')?.value})
}
const [dest,...cases]=process.argv.slice(2)
mkdirSync(dest,{recursive:true})
for(const item of cases){
  const [slug,side]=item.split(':')
  const browser=await launch()
  const errors=[]
  try{
    const tab=await openTab(browser,{phone:{...PHONE,dpr:2,cpu:6},inject:['('+instrument+')()']})
    tab.on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.exception?.description??e.exceptionDetails.text))
    tab.on('Runtime.consoleAPICalled',e=>{if(e.type==='error')errors.push(e.args.map(a=>a.value??a.description))})
    await tab.send('Network.setBlockedURLs',{urls:['*v.akalan.dev*','*api.github.com*','*api.open-meteo.com*']})
    await tab.throttle(6)
    const page=pageOf(slug)
    await tab.goto('http://127.0.0.1:'+(side==='a'?5221:5222)+page.path)
    await tab.waitFor('document.fonts.status==="loaded" && document.querySelector("#app main")!==null',20000)
    await sleep(5000)
    if(slug==='slider'){
      await centre(tab)
      await sleep(1600)
      await perform(tab,page)
    }else if(slug==='home'){
      await sleep(2600)
      await tab.evaluate('scrollTo(0,innerHeight)')
    }
    await sleep(1500)
    const row=await tab.evaluate('profile()')
    writeFileSync(join(dest,slug+'-'+side+'.json'),JSON.stringify({errors,...row},null,2))
    assert.ok(row.gl.length&&row.gl.every(v=>v===0))
    assert.deepEqual(errors,[])
    console.log(item,row.events.length,row.controls,row.value)
  }finally{await browser.close()}
}
