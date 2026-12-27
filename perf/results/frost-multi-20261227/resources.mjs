// Run against the built perf/fixtures/frost test page. No timing probes here.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { launch, openTab, PHONE, sleep } from '../../lib/cdp.mjs'

function probe(fail) {
  const gl = WebGL2RenderingContext.prototype
  const textures = new Map(), fbos = new Set(), contexts = new Set()
  const calls = { allocated: 0, deleted: 0, failed: 0, peak: 0 }
  const wrap = (key, hook) => {
    const original = gl[key]
    gl[key] = function(...args) { return hook(this, args, () => original.apply(this, args)) }
  }
  const on3 = c => c.getParameter(c.ACTIVE_TEXTURE) === c.TEXTURE3
  wrap('texStorage2D', (c, args, run) => {
    if (on3(c) && args[2] === c.RGBA8) {
      textures.set(c.getParameter(c.TEXTURE_BINDING_2D), args.slice(3))
      contexts.add(c)
      calls.allocated++
      calls.peak = Math.max(calls.peak,textures.size)
    }
    return run()
  })
  wrap('framebufferTexture2D', (c,args,run) => {
    if (textures.has(args[3])) fbos.add(c.getParameter(c.FRAMEBUFFER_BINDING))
    return run()
  })
  wrap('checkFramebufferStatus', (c,args,run) => {
    if (fail && !calls.failed && fbos.size === 2 && fbos.has(c.getParameter(c.FRAMEBUFFER_BINDING))) {
      calls.failed++
      return c.FRAMEBUFFER_INCOMPLETE_ATTACHMENT
    }
    return run()
  })
  wrap('deleteTexture', (c,args,run) => {
    if (textures.delete(args[0])) calls.deleted++
    return run()
  })
  wrap('deleteFramebuffer', (c,args,run) => { fbos.delete(args[0]); return run() })
  window.audit = () => ({...calls, sizes:[...textures.values()], fbos:fbos.size,
    gl:[...contexts].map(c=>c.isContextLost() ? 'lost' : c.getError())})
  window.exercise = async () => {
    const cards = [...document.querySelectorAll('.plate')]
    for (let i=0;i<cards.length*2;i++) {
      const el=cards[i%cards.length]
      const r=el.getBoundingClientRect()
      for(const type of ['pointerdown','pointermove','pointerup']) {
        el.dispatchEvent(new PointerEvent(type,{pointerId:1,pointerType:'mouse',bubbles:true,
          buttons:type==='pointerup'?0:1,clientX:r.x+r.width/2+i,clientY:r.y+r.height/2}))
        for(let f=0; f<4; f++)await new Promise(requestAnimationFrame)
      }
    }
  }
}
const browser=await launch()
const out={}
try {
  for(const test of ['pair','failure','pressure']){
    const many=test==='pressure'
    const tab=await openTab(browser,{phone:{...PHONE,dpr:2},inject:['('+probe+')('+(test==='failure')+')']})
    const errors=[]
    tab.on('Runtime.exceptionThrown', e=>errors.push(e.exceptionDetails.text))
    tab.on('Runtime.consoleAPICalled', e=>{if(['error','warning'].includes(e.type))errors.push(e.type)})
    const {evaluate,waitFor}=tab
    const states=out[test]={}
    async function capture(name, n) {
      const state=states[name]=await evaluate('audit()')
      console.log(test,name,state)
      assert.deepEqual(state.gl,[0])
      assert.equal(state.sizes.length,n)
      assert.equal(state.fbos,n)
      assert.equal(state.allocated-state.deleted,n)
      assert.ok(state.sizes.slice(1).reduce((sum,[w,h])=>sum+w*h,0)<=1048576)
      assert.ok(state.peak<=4)
      assert.deepEqual(errors,[])
    }
    await tab.goto('http://127.0.0.1:5222/?surface=frosted&count='+(many?5:2))
    if(many) await evaluate("document.querySelector('head').insertAdjacentHTML('beforeend','<style>.plate{height:130px}main{gap:10px}</style>')")
    await waitFor('[...document.querySelectorAll(".plate")].length>0 && [...document.querySelectorAll(".plate")].every(el=>el.hasAttribute("data-glass-ready"))',12000)
    await sleep(900)
    await evaluate('exercise()')
    await capture('active',many?4:test==='failure'?1:2)
    if(test==='failure') assert.equal(states.active.failed,1)
    if(test==='pair') {
      // Move both cards offscreen but leave a third, non-frosted glass view visible.
      await evaluate("fixture.update({count:3})")
      await evaluate("document.querySelector('.plate:last-child').style.height='30px'")
      await sleep(500)
      await evaluate("document.querySelectorAll('.plate:not(:last-child)').forEach(el=>el.style.transform='translateY(-2000px)')")
      await sleep(2600)
      await capture('offscreen',1)
      await evaluate("document.querySelectorAll('.plate').forEach(el=>el.style.transform='')")
      await sleep(500)
      await evaluate('exercise()')
      await capture('returned',2)
    }
    if(many) {
      await evaluate('exercise()')
      await capture('repeat',4)
      assert.equal(states.repeat.allocated,states.active.allocated)
    }
    await evaluate('fixture.update({count:0})')
    await waitFor('!audit().sizes.length',5000)
    await capture('unmounted',0)
    await tab.close()
  }
  writeFileSync(new URL(process.argv[2] || 'resources.json',import.meta.url),JSON.stringify(out,null,2)+'\n')
}finally{await browser.close()}
