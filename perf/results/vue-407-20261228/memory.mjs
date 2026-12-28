// Untimed lifecycle diagnostic on the same builds as the cross-framework run.
// Only count attached canvases and level-zero storage requested from WebGL.
import { launch, openTab, PHONE, sleep } from '../../lib/cdp.mjs'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { spawn } from 'node:child_process'

function instrument() {
  const textures = new Map(), states = new Map()
  const proto = WebGL2RenderingContext.prototype
  for (const name of ['activeTexture','bindTexture','deleteTexture','texImage2D','texStorage2D','texStorage3D']) {
    const fn = proto[name]
    proto[name] = function (...a) {
      const result = fn.apply(this,a)
      if (!states.has(this)) states.set(this,{unit:this.TEXTURE0, bound:new Map()})
      const state = states.get(this)
      const key = state.unit + ':' + a[0]
      if (name === 'activeTexture') state.unit=a[0]
      else if (name === 'bindTexture') state.bound.set(key,a[1])
      else if (name === 'deleteTexture') textures.delete(a[0])
      else if ((a[0]===this.TEXTURE_2D||a[0]===this.TEXTURE_2D_ARRAY) && state.bound.get(key)) {
        if (name === 'texImage2D' && a[1]!==0) return result
        const pixels = name==='texImage2D' && a.length===6 ? a[5].width*a[5].height : a[3]*a[4]*(name==='texStorage3D'?a[5]:1)
        textures.set(state.bound.get(key),pixels)
      }
      return result
    }
  }
  window.inspect = () => {
    const canvases = [...document.querySelectorAll('canvas')]
    const main = document.querySelector('main canvas')
    const gl = [...states.keys()]
    return { width:innerWidth,height:innerHeight,dpr:devicePixelRatio,
      pixels:canvases.reduce((n,c)=>n+c.width*c.height,0), textures:textures.size,
      texels:[...textures.values()].reduce((a,b)=>a+b,0),
      buffers:gl.map(g=>[g.drawingBufferWidth,g.drawingBufferHeight]),
      errors:gl.map(g=>g.getError()), lost:gl.some(g=>g.isContextLost()),
      visible:main?.getBoundingClientRect().top<innerHeight && main?.getBoundingClientRect().bottom>0 }
  }
}
const extended = process.argv.includes('--extended')
const data={}
for(const side of ['c','b']){
  const server=spawn(process.execPath,['perf/lib/serve.mjs','perf/out/dec28/cross/dist-'+side,'5257'],{stdio:'inherit'})
  try {
    await sleep(700)
    assert.equal(server.exitCode,null)
    const browser=await launch()
    try {
      for (const slug of extended ? ['select40'] : ['badge','button','sliders','checks','many','select40','cards']) {
        const tab=await openTab(browser,{phone:{...PHONE,dpr:2},inject:['('+instrument+')()']})
        const errors=[]
        tab.on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.text))
        tab.on('Runtime.consoleAPICalled',e=>{if(e.type==='error')errors.push(e.args[0].value)})
        await tab.throttle(6)
        await tab.goto('http://127.0.0.1:5257/components/'+slug)
        await tab.waitFor('window.inspect()?.texels>1 && inspect().visible')
        await sleep(1500)
        const row=data[slug+'-'+side]={}
        const take=async(key,visible)=>{
          const x=row[key]=await tab.evaluate('inspect()')
          assert.deepEqual([x.width,x.height,x.dpr],[393,780,2])
          assert.ok(x.errors.length&&x.errors.every(e=>e===0)&&!x.lost&&x.visible===visible&&x.pixels>0)
        }
        await take('active',true)
        if(slug==='select40'){
          await tab.evaluate("document.querySelector('[role=combobox]').click()")
          await tab.waitFor("document.querySelectorAll('[role=option]').length===40")
          await sleep(1700)
          await take('open',true)
          for(const type of ['keyDown','keyUp'])await tab.send('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27})
          await tab.waitFor("document.querySelector('[role=combobox]').getAttribute('aria-expanded')!=='true'")
          await sleep(3100)
          await take('closed',true)
        }
        await tab.evaluate("document.body.style.transform='translateY(300vh)'")
        await sleep(500)
        await take('short',false)
        await sleep(2800)
        await take('long',false)
        if (extended) {
          await sleep(4000)
          await take('later',false)
        }
        await tab.evaluate("document.body.style.removeProperty('transform')")
        await tab.waitFor('inspect().texels>1 && inspect().visible')
        await sleep(1200)
        await take('back',true)
        if (extended) {
          await sleep(3200)
          await take('restored',true)
          await tab.evaluate("document.querySelector('[role=combobox]').click()")
          await tab.waitFor("document.querySelectorAll('[role=option]').length===40")
          await sleep(1600)
          await take('reopened',true)
          await tab.evaluate("document.querySelectorAll('[role=option]')[1].click()")
          await tab.waitFor("window.record.join()==='2' && document.querySelector('[role=combobox]').textContent.includes('City 2')")
          row.selected = 'City 2'
        }
        assert.deepEqual(errors,[])
        console.log(slug,side,row.active.texels,row.long.texels,row.back.texels)
        await tab.close()
        writeFileSync(new URL(extended?'./select-memory.json':'./memory.json',import.meta.url),JSON.stringify(data,null,2)+'\n')
      }
    }finally{await browser.close()}
  }finally{server.kill()}
}
