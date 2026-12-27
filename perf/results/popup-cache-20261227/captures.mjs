// Separate from timing runs. Identify staging canvases by their actual use as
// texture-unit-zero upload sources, and page canvases by the staging copies.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { launch, openTab, PHONE, sleep } from '../../lib/cdp.mjs'
import { centre, pageOf, perform } from '../../kit/pages.mjs'
import { endStateExpression } from '../../kit/outcomes.mjs'

function probe(){
  const gl = WebGL2RenderingContext.prototype, ctx = CanvasRenderingContext2D.prototype
  const units = new WeakMap(), targets = new Set(), sources = new Map(), contexts = new Set()
  const active = gl.activeTexture, upload = gl.texSubImage2D, clear = ctx.clearRect, draw = ctx.drawImage
  let counts = new Map()
  const stats = canvas => {
    let row = counts.get(canvas)
    if (!row) counts.set(canvas,row={clears:0,staged:0,uploads:0,pixels:0})
    return row
  }
  gl.activeTexture = function(unit) {units.set(this,unit);return active.call(this,unit)}
  gl.texSubImage2D = function(...args){
    const source = args.at(-1)
    contexts.add(this)
    if (source instanceof HTMLCanvasElement && units.get(this)===this.TEXTURE0) {
      targets.add(source)
      stats(source).uploads++
    }
    return upload.apply(this,args)
  }
  ctx.clearRect = function(x,y,w,h){
    if (!this.canvas.isConnected) {
      const row = stats(this.canvas)
      row.clears++
      row.pixels+=w*h
    }
    return clear.call(this,x,y,w,h)
  }
  ctx.drawImage = function(source,...args){
    if(!this.canvas.isConnected && source instanceof HTMLCanvasElement && !source.isConnected && args.length===2 && !args[0] && !args[1]){
      if(!sources.has(this.canvas))sources.set(this.canvas,new Set())
      sources.get(this.canvas).add(source)
      stats(this.canvas).staged++
    }
    return draw.call(this,source,...args)
  }
  window.reset = ()=>{counts=new Map()}
  window.report = ()=>{
    const all=[...targets].filter(t=>sources.has(t))
    const pages = new Set(all.flatMap(t=>[...sources.get(t)]))
    const sum = k=>all.reduce((n,t)=>n+stats(t)[k],0)
    return {clears:sum('clears'),pixels:sum('pixels'),staged:sum('staged'),uploads:sum('uploads'),
      snapshots:[...pages].reduce((n,p)=>n+stats(p).clears,0),gl:[...contexts].map(c=>c.isContextLost()?'lost':c.getError())}
  }
  window.setBackground = async () => {
    const surface = document.createElement('div')
    surface.id='test-fill'
    surface.style.cssText='position:fixed;inset:0;background:#bd1e3a;pointer-events:none;z-index:-1'
    document.body.append(surface)
    for (const node of document.body.children) if(node!==surface)node.setAttribute('data-glass-skip','')
    window.refreshBackdrop=async (color)=>{
      if (color) surface.style.background=color
      await new Promise(resolve=>setTimeout(resolve,180))
      surface.dispatchEvent(new Event('scroll'))
      for(let i=0;i<4;i++)await new Promise(requestAnimationFrame)
    }
    for(let i=0;i<29;i++)await window.refreshBackdrop()
  }
  window.centers=()=>[...targets].filter(t=>sources.has(t)&&stats(t).uploads&&t.width&&t.height)
    .map(t=>[t.width,t.height,...t.getContext('2d').getImageData(t.width>>1,t.height>>1,1,1).data])
}

const results={}
for(const slug of ['select','menu'])for(const side of ['a','b']){
  const browser=await launch()
  try{
    const page=pageOf(slug)
    const tab=await openTab(browser,{phone:{...PHONE,dpr:2},inject:['('+probe+')()']})
    const errors=[]
    tab.on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.exception?.description??e.exceptionDetails.text))
    tab.on('Runtime.consoleAPICalled',e=>{if(['error','warning'].includes(e.type))errors.push(e.args.map(a=>a.value??a.description))})
    await tab.send('Network.setBlockedURLs',{urls:['*v.akalan.dev*','*api.github.com*']})
    await tab.throttle(6)
    await tab.goto('http://127.0.0.1:'+(side==='a'?5221:5222)+page.path)
    await tab.waitFor('document.querySelector(".docs-primary [data-glass-ready]") && document.fonts.status==="loaded"')
    await centre(tab)
    await sleep(1250)
    const {evaluate}=tab
    await evaluate('reset()')
    await perform(tab,page)
    await sleep(page.after)
    const motion=await evaluate('report()')
    const outcome=await evaluate(endStateExpression(page))
    assert.ok(outcome.ok,JSON.stringify(outcome))
    await sleep(2200)
    await evaluate('setBackground()')
    const stable=await evaluate('(async()=>{reset(); for(let i=0;i<6;i++)await refreshBackdrop();return report()})()')
    const change=await evaluate('(async()=>{reset();await refreshBackdrop("#146ed2");return {counts:report(),pixels:centers()}})()')
    assert.deepEqual(errors,[])
    for(const sample of [motion,stable,change.counts]) assert.ok(sample.gl.length && sample.gl.every(v=>v===0))
    console.log(slug,side,{motion,stable,change:JSON.stringify(change)})
    results[slug+side]={motion,stable,change,outcome,errors}
  }finally{await browser.close()}
}
writeFileSync(new URL('captures.json',import.meta.url),JSON.stringify(results,null,2)+'\n')
for(const slug of ['menu','select']){
  const a=results[slug+'a'],b=results[slug+'b']
  assert.ok(a.motion.clears>b.motion.clears)
  assert.ok(a.stable.uploads>b.stable.uploads)
  // Ignore other staging buffers on the docs page, including the 194×49 header.
  const width = slug === 'select' ? 578 : 162
  for (const side of [a,b]) assert.ok(side.change.pixels.some(p=>p.join() === [width,240,20,110,210,255].join()))
}
