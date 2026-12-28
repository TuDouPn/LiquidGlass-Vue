// Non-timed checks using the actual Vue benchmark bundle.
import { launch, openTab, PHONE, sleep } from '../../lib/cdp.mjs'
import { perform, pageOf } from '../../kit/pages.mjs'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
function observe(mode) {
  const p = WebGL2RenderingContext.prototype
  window.counts={made:0, released:0, blit:0, packed:0, listeners:0, raw:0}
  const grids=new Set()
  const add=HTMLElement.prototype.addEventListener, remove=HTMLElement.prototype.removeEventListener
  HTMLElement.prototype.addEventListener=function(name,...args){
    if(name==='pointerrawupdate')counts.listeners++
    return add.call(this,name,...args)
  }
  HTMLElement.prototype.removeEventListener=function(name,...args){
    if(name==='pointerrawupdate')counts.listeners--
    return remove.call(this,name,...args)
  }
  window.addEventListener('pointerrawupdate',()=>counts.raw++,{passive:true})
  if(mode==='regular') {
    for(let obj=window;obj;obj=Object.getPrototypeOf(obj)){
      if(Object.hasOwn(obj,'onpointerrawupdate'))delete obj.onpointerrawupdate
    }
  }
  for(const name of ['texStorage2D','deleteTexture','blitFramebuffer','uniform2i','drawArrays']){
    const base=p[name]
    p[name]=function(...args){
      window.ctx=this
      if(name==='texStorage2D'&&args[2]===this.RG32UI) {
        counts.made++
        grids.add(this.getParameter(this.TEXTURE_BINDING_2D))
      }
      if(name==='deleteTexture' && grids.delete(args[0]))counts.released++
      if(name==='blitFramebuffer') counts.blit++
      if(name==='uniform2i'&&(args[1]||args[2])) counts.packed++
      return base.apply(this,args)
    }
  }
  if (mode === 'missing-buffer') p.createFramebuffer=()=>null
  if (mode === 'incomplete') p.checkFramebufferStatus=()=>WebGL2RenderingContext.FRAMEBUFFER_UNSUPPORTED
  if (mode === 'css') for (const Canvas of [HTMLCanvasElement, OffscreenCanvas]) {
    const get = Canvas.prototype.getContext
    Canvas.prototype.getContext = function(type,...args) {
      return type === 'webgl2' ? null : get.call(this,type,...args)
    }
  }
}
const server=spawn(process.execPath,['perf/lib/serve.mjs','perf/out/slider28/cross/dist-b','5268'])
try {
  await sleep(450)
  assert.equal(server.exitCode,null)
  const browser=await launch()
  try {
    for(const mode of ['normal','regular','missing-buffer','incomplete','css']){
      const tab = await openTab(browser, {phone:{...PHONE,dpr:2},inject:['('+observe+')('+JSON.stringify(mode)+')']})
      const errors=[]
      tab.on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.text))
      tab.on('Runtime.consoleAPICalled',e=>{if(e.type==='error')errors.push(e.args[0].value)})
      await tab.goto('http://127.0.0.1:5268/components/sliders')
      await tab.waitFor('document.querySelectorAll("input[type=range]").length===8')
      await sleep(1100)
      await perform(tab,pageOf('slider'))
      await tab.waitFor('[...document.querySelectorAll("input[type=range]")].every(e=>e.value==="83")',3000)
      const packing=['normal','regular'].includes(mode)
      if(packing)await tab.waitFor('counts.packed && counts.made===counts.released',6500)
      assert.equal(await tab.evaluate('window.record.length'),21)
      assert.equal(await tab.evaluate('counts.listeners'),0)
      const stats=await tab.evaluate('counts')
      if(mode!=='css'){
        assert.deepEqual(await tab.evaluate('[ctx.getError(),ctx.isContextLost()]'),[0,false])
        assert.equal(stats.made,stats.released)
        assert.equal(stats.packed>0,packing)
        assert.equal(stats.blit,0)
        assert.ok(await tab.evaluate('[...document.querySelectorAll("main canvas")].every(c=>c.getContext("2d").getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v))'))
      }
      const run = code => tab.evaluate('(()=>{ const input=document.querySelector("input[type=range]");'+code+'})()')
      assert.equal(await run('return input.labels[0].textContent'), 'Brightness')
      await run("input.focus()")
      for(const [key,value,modifiers=0] of [['Home',0],['ArrowRight',1],['PageUp',11],['ArrowRight',21,8],['End',100]]) {
        for(const type of ['keyDown','keyUp'])await tab.send('Input.dispatchKeyEvent',{type,key,code:key,modifiers})
        assert.equal(await run('return input.valueAsNumber'),value)
      }
      await run("input.dir='rtl'; input.focus()")
      for(const type of ['keyDown','keyUp'])await tab.send('Input.dispatchKeyEvent',{type,key:'ArrowRight',code:'ArrowRight'})
      assert.equal(await run('return input.valueAsNumber'),99)
      await run("input.value='37';input.dispatchEvent(new Event('input',{bubbles:true}))")
      assert.equal(await tab.evaluate('window.record.at(-1)'),37)
      assert.deepEqual(errors,[])
      console.log(mode,stats,'keyboard, label, adjustment and drag OK')
      await tab.close()
    }
  } finally {await browser.close()}
} finally {server.kill()}
