// Deterministic two-card screenshots, separate from all timing runs.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { launch, openTab, PHONE, sleep } from '../../lib/cdp.mjs'
import { clockSource } from '../../lib/clock.mjs'
import { decodePng } from '../../lib/png.mjs'

function prepare() {
  const proto = WebGL2RenderingContext.prototype
  const link = proto.linkProgram
  const contexts = new Set()
  proto.linkProgram = function(program) {
    link.call(this,program)
    if (!this.getProgramParameter(program,this.LINK_STATUS)) throw Error(this.getProgramInfoLog(program))
    contexts.add(this)
  }
  window.checkGL = () => [...contexts].map(c=>c.isContextLost() ? 'lost' : c.getError())
  document.addEventListener('DOMContentLoaded', () => {
    document.documentElement.style.overflowX = document.body.style.overflowX = 'clip'
  })
  window.step = async (card, change) => {
    if (change) {
      if (change.firstWidth) document.querySelector('.plate').style.width = change.firstWidth + 'px'
      else await fixture.update(change)
      await __clock.frame(10,1000/60)
    }
    const el = document.querySelectorAll('.plate')[card]
    const rect = el.getBoundingClientRect()
    for(const type of ['pointerdown','pointerup']) {
      el.dispatchEvent(new PointerEvent(type,{pointerType:'mouse',pointerId:1,bubbles:true,
        buttons:type==='pointerdown'?1:0,clientX:rect.left+73,clientY:rect.top+120}))
      await __clock.frame(6,1000/60)
    }
    return Promise.all([...document.querySelectorAll('.plate canvas')].map(async canvas=>{
      const {width,height} = canvas
      const ctx = new OffscreenCanvas(width,height).getContext('2d',{willReadFrequently:true})
      ctx.drawImage(canvas,0,0)
      const pixels=ctx.getImageData(0,0,width,height).data
      if(!pixels.some((v,i)=>i%4===3&&v)) throw Error('No glass')
      const hash=await crypto.subtle.digest('SHA-256',pixels)
      return [width,height,Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')]
    }))
  }
}

const changes=[null,null,null,{background:'#ea678e'},null,{firstWidth:302},null,
  {firstWidth:362},null,{dark:true},null,{blur:7},null,{dark:false,kind:'hybrid'},null,
  {kind:'liquid'},null,{kind:'frosted',id:1},null]
async function record(port) {
  const browser=await launch()
  try {
    const clock=clockSource({epoch:Date.UTC(2026,11,26)}).replace('const t0 = nNow(),','const t0 = 100,')
    const tab=await openTab(browser,{phone:{...PHONE,dpr:2},inject:['('+prepare+')()',clock+';window.__clock.freeze()']})
    const errors=[]
    tab.on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.text))
    tab.on('Runtime.consoleAPICalled',e=>{if(['error','warning'].includes(e.type))errors.push(e.type)})
    await tab.throttle(6)
    await tab.goto('http://127.0.0.1:'+port+'/?surface=frosted&count=2')
    await tab.waitFor('window.fixture && document.querySelectorAll(".plate canvas").length===2 && document.fonts.status==="loaded"')
    await tab.evaluate('__clock.frame(165,1000/60)')
    const frames=[]
    for(const [i,change] of changes.entries()) {
      const canvases=await tab.evaluate('step('+(i%2)+','+JSON.stringify(change)+')')
      assert.equal(canvases.length,2)
      await sleep(45)
      const png=await tab.send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false})
      const {data}=decodePng(Buffer.from(png.data,'base64'))
      frames.push({change,canvases,screen:createHash('sha256').update(data).digest('hex')})
    }
    assert.deepEqual(await tab.evaluate('checkGL()'),[0])
    assert.deepEqual(errors,[])
    return frames
  } finally {await browser.close()}
}
const a=await record(5221),b=await record(5222)
const differences=k=>a.flatMap((f,i)=>JSON.stringify(f[k])===JSON.stringify(b[i][k])?[]:[i])
const diff={screen:differences('screen'),canvases:differences('canvases')}
writeFileSync(new URL('final/screens.json',import.meta.url),JSON.stringify({diff,a,b},null,2)+'\n')
console.log('Frames',a.length,diff)
assert.deepEqual(diff,{screen:[],canvases:[]})
