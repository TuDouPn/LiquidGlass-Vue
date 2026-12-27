// Production package checks, deliberately separate from timing and screenshot comparisons.
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { build, preview } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { GlassCarousel } from '../../../dist-lib/liquidglass-vue.js'
import { launch, openTab, PHONE, DESKTOP, sleep } from '../../lib/cdp.mjs'

const items = [1,2,3].map(id=>({id,label:'Page '+id}))
for (const bend of [false,true,{split:0}]) {
  const html=await renderToString(createSSRApp({render:()=>h(GlassCarousel,{items,label:'Pages',bend})}))
  assert.equal(html.includes('feDisplacementMap'),!!bend)
  assert.ok(html.includes('Page 2') && !html.includes('data-glass-bent'))
}
console.log('SSR with default, bent and customized slides OK')

function probe() {
  window.stats={programs:0,uploads:0,draws:0,deletes:0}
  const gl=WebGL2RenderingContext.prototype
  const source=gl.shaderSource
  gl.shaderSource=function(shader,code) {
    if(code.includes('swellReach') && code.includes('pictures')) {
      window.edgeGL=this
      stats.programs++
    }
    return source.call(this,shader,code)
  }
  for(const [name,key] of [['drawArrays','draws'],['texImage2D','uploads'],['deleteTexture','deletes']]){
    const fn=gl[name]
    gl[name]=function(...args) {
      if (this===window.edgeGL) stats[key]++
      return fn.apply(this,args)
    }
  }
}

const outDir=mkdtempSync(join(tmpdir(),'carousel-edge-'))
const config={root:import.meta.dirname,configFile:false,logLevel:'error',build:{outDir}}
let server,browser
const results=[]
try {
  await build(config)
  server=await preview({...config,preview:{host:'127.0.0.1',port:0}})
  browser=await launch()
  for (const mode of ['desktop','touch','fallback']) {
    const errors=[]
    const inject=['('+probe+')()']
    if(mode==='fallback') inject.push(`const native=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(k,...args){return k==='webgl2'?null:native.call(this,k,...args)}`)
    const tab=await openTab(browser,{phone:mode==='desktop'?DESKTOP:{...PHONE,dpr:2},inject})
    const {on,send,evaluate}=tab
    on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.exception?.description??e.exceptionDetails.text))
    on('Runtime.consoleAPICalled',e=>{if(['warning','error'].includes(e.type)) errors.push(e.args.map(a=>a.value??a.description))})
    if(mode==='fallback') await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
    await tab.goto(server.resolvedUrls.local[0])
    const wait=async (expr,ms=5000)=>{
      try {await tab.waitFor(expr,ms)} catch(error) {
        console.log(mode,errors,await evaluate('({stats,page:sample.page,ready:ready(),hash:hashes(),gl:window.edgeGL?.getError()})'))
        throw error
      }
    }
    await wait('window.sample && viewport()')
    assert.ok(await evaluate('!edges().length && !stats.programs'))
    await evaluate('sample.bend={split:0};sample.fade={edge:"12%",blur:2};true')
    await wait('edges().length===2 && document.querySelectorAll(".glass-carousel-blur").length===2')
    if(mode==='fallback') {
      await sleep(400)
      assert.ok(await evaluate('!ready() && getComputedStyle(hosts()[0]).filter.includes("url") && !stats.programs'))
      await evaluate('document.querySelector(".glass-carousel-arrow.is-next").click()')
      await wait('sample.page===3')
      assert.deepEqual(errors,[])
      console.log('No WebGL2: SVG fallback, reduced motion and navigation OK')
      await tab.close()
      continue
    }
    await wait('ready() && hashes().every(Boolean)')
    await sleep(800)
    const initial=await evaluate('({hashes:hashes(),...stats})')
    await sleep(250)
    assert.equal(await evaluate('stats.draws'),initial.draws)
    await evaluate('sample.bend.split=1.2')
    await wait('stats.draws>'+initial.draws)
    assert.notDeepEqual(await evaluate('hashes()'),initial.hashes)
    assert.equal(await evaluate('stats.uploads'),initial.uploads)
    await evaluate('sample.fade=true')
    await wait('hosts()[0].hasAttribute("data-edge-fade")')
    const before=await evaluate('({...stats})')
    if(mode==='desktop'){
      await evaluate('viewport().focus()')
      for(const type of ['rawKeyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39})
    } else {
      const [x,y,w]=await evaluate('(()=>{const b=viewport().getBoundingClientRect();return [b.x,b.y+b.height/2,b.width]})()')
      await tab.touch('touchStart',x+w*.75,y)
      for(let i=1;i<=14;i++){await tab.touch('touchMove',x+w*(.75-.5*i/14),y);await sleep(16)}
      await tab.touch('touchEnd')
    }
    await wait('sample.page===3')
    await sleep(1000)
    const moved=await evaluate('({...stats})')
    assert.equal(moved.uploads,before.uploads)
    assert.ok(moved.draws>before.draws)
    await evaluate('sample.color="#00db78"')
    await wait('stats.uploads>'+moved.uploads)
    const color=await evaluate('hashes()')
    await evaluate(`sample.image='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="256" height="170"><rect width="256" height="170" fill="orange"/></svg>')`)
    await wait('ready() && [...document.images].every(i=>i.naturalWidth) && hashes().join()!=="'+color.join()+'"')
    await evaluate('sample.image="";sample.dynamic=true')
    await wait('!ready() && getComputedStyle(hosts()[0]).filter.includes("url")')
    await evaluate('sample.dynamic=false')
    await wait('ready()')
    await evaluate('window.lose=edgeGL.getExtension("WEBGL_lose_context");lose.loseContext()')
    await wait('!ready() && edgeGL.isContextLost()')
    await sleep(200)
    await evaluate('lose.restoreContext()')
    await wait('ready() && !edgeGL.isContextLost() && hashes().every(Boolean)')
    assert.equal(await evaluate('edgeGL.getError()'),0)
    await evaluate('sample.second=true')
    await wait('hosts().length===2 && hosts().every(el=>el.hasAttribute("data-glass-bent"))')
    assert.equal(await evaluate('stats.programs'),2)
    await evaluate('sample.second=false;sample.orientation="vertical";sample.size=150')
    await wait('ready() && edges().every(c=>c.width>c.height && c.height===100)')
    await evaluate('document.documentElement.classList.add("dark");sample.size=250')
    await wait('!ready()')
    await evaluate('sample.size=150')
    await wait('ready()')
    await evaluate('sample.count=17')
    await wait('!ready()')
    await evaluate('sample.count=4')
    await wait('ready()')
    await evaluate('document.querySelector("main").style.transform="translateY(200vh)"')
    await wait('edges().every(c=>c.width===0 && c.height===0)',4600)
    await evaluate('document.querySelector("main").style.transform=""')
    await wait('ready() && hashes().every(Boolean)')
    const alive=await evaluate('stats.deletes')
    await evaluate('sample.visible=false')
    await wait('stats.deletes>'+alive+' && !edges().length')
    assert.deepEqual(errors,[])
    results.push({mode,initial,before,moved,final:await evaluate('stats'),errors})
    console.log(mode,'scroll reuse, tuning, async image, fallback, context restore, sharing, resize, offscreen and teardown OK')
    await tab.close()
  }
  writeFileSync(new URL('lifecycle.json',import.meta.url),JSON.stringify(results,null,2)+'\n')
}finally{
  await browser?.close()
  await server?.close()
  rmSync(outDir,{recursive:true,force:true})
}
