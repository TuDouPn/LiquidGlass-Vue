// Run after building with --bench. Uses the same renderer as Android without
// touching the connected device or requiring an app installed on the desktop.
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const { chromium } = createRequire(new URL('../../../uni-app/package.json', import.meta.url))('playwright-core')
const file = name => fileURLToPath(new URL('../../../uni-app/src/static/roam/app.' + name, import.meta.url))
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport:{width:492,height:1071}, hasTouch:true })
  page.setDefaultTimeout(6500)
  const errors = []
  page.on('pageerror', e=>errors.push(e.message))
  await page.setContent('<main class="roam-page"></main>')
  await page.addStyleTag({ path:file('css') })
  await page.addScriptTag({ path:file('js') })
  await page.evaluate(async () => {
    window.sheetUV = new Set()
    window.batches = []
    window.overscan = new Map()
    window.uploads = []
    window.regions = new Map()
    const gl = WebGL2RenderingContext.prototype
    for (const key of ['texImage2D','texSubImage2D']) {
      const upload = gl[key]
      gl[key] = function(...args) {
        const source = args.at(-1)
        if (source instanceof HTMLCanvasElement) window.uploads.push(source)
        return upload.apply(this,args)
      }
    }
    const instanced = gl.drawArraysInstanced, draw = gl.drawArrays
    gl.drawArraysInstanced = function(...args) {
      window.batches.push(args[3])
      return instanced.apply(this,args)
    }
    gl.drawArrays = function(...args) {
      const program = this.getParameter(this.CURRENT_PROGRAM)
      const loc = this.getUniformLocation(program,'uBackRegion')
      const slot = this.getUniformLocation(program,'uMarquee')
      if (slot && this.getUniform(program,slot)[0]<0) {
        const active = this.getUniform(program,this.getUniformLocation(program,'uSlideA'))
        sheetUV.add(active[0].toFixed(3))
      }
      const result = draw.apply(this,args)
      if (loc) {
        const uv = [...this.getUniform(program,loc)]
        if (uv[2]<0.99 || uv[3]<0.99) {
          const channel = this.getParameter(this.ACTIVE_TEXTURE)
          this.activeTexture(this.TEXTURE0)
          const tex = this.getParameter(this.TEXTURE_BINDING_2D)
          this.activeTexture(channel)
          if (tex && !regions.has(tex)) regions.set(tex, new Set())
          if (tex) regions.get(tex).add(uv.join(','))
          if (tex && uv[3] < 0.95 && uv[2] > 0.99) {
            if (!overscan.has(tex)) overscan.set(tex,new Set())
            overscan.get(tex).add(uv[1]+','+uv[3])
          }
        }
      }
      return result
    }
    // Sample what is actually presented. On the direct path the original
    // controls are only layout anchors and never receive a 2D canvas copy.
    window.pixels = () => {
      const stage = document.querySelector('[data-glass-control-stage]')
      const bounds = stage?.getBoundingClientRect()
      const ctx = document.createElement('canvas').getContext('2d')
      if (stage) {
        ctx.canvas.width = stage.width
        ctx.canvas.height = stage.height
        ctx.drawImage(stage,0,0)
      }
      return [...document.querySelectorAll('canvas:not([data-glass-control-stage])')].map(c => {
        const r = c.getBoundingClientRect()
        let data
        if (stage && c.style.visibility === 'hidden') {
          // The transparent shadow margins can contain another control.
          // Compare the same physical track area for each instance.
          const hit = c.parentElement.getBoundingClientRect()
          const sx = stage.width/bounds.width, sy = stage.height/bounds.height
          const x = Math.round((r.left-bounds.left)*sx) + Math.round((hit.left-r.left)*sx)
          const y = Math.round((r.top-bounds.top)*sy) + Math.round((hit.top-r.top)*sy)
          data = ctx.getImageData(x,y,Math.round(hit.width*sx),Math.round(hit.height*sy)).data
        } else data = c.getContext('2d').getImageData(0,0,c.width,c.height).data
        return data.reduce((sum,n)=>sum+n,0)
      })
    }
    if (!GlassRoam.revision) throw Error('Build with --bench before running verify.mjs')
    await GlassRoam.mount(document.querySelector('main'))
    await GlassRoam.show('Grid')
  })
  await page.waitForFunction(()=>document.querySelectorAll('[data-glass-control-stage]').length===1 &&
    pixels().length===8 && pixels().every(Boolean))
  assert.equal(await page.evaluate(()=>[...document.querySelectorAll('canvas')].filter(c=>c.style.visibility==='hidden').length),8)
  assert.ok(await page.evaluate(()=>!!document.querySelector('[data-glass-control-stage]').getContext('webgl2')))
  const readGrid = async () => {
    const totals = await page.evaluate(()=>pixels())
    for (let i=2; i<8; i++) assert.ok(Math.abs(totals[i]-totals[i%2])<totals[i]*0.005, 'Every instance must use the same optical parameters')
    return totals.slice(0,2)
  }
  const off = await readGrid()
  // A grid can move without changing any of its control sizes. Check both
  // the top of the surface and the bottom row after a reflow and page scroll.
  const aligned = () => {
    const layer = document.querySelector('[data-glass-control-stage]')
    if (!layer) return false
    const box = layer.getBoundingClientRect()
    const anchors = [...document.querySelectorAll('canvas:not([data-glass-control-stage])')].map(c=>c.getBoundingClientRect())
    return Math.abs(box.top - Math.min(...anchors.map(r=>r.top))) < 1 &&
      Math.abs(box.bottom - Math.max(...anchors.map(r=>r.bottom))) < 1 &&
      Math.abs(box.left - Math.min(...anchors.map(r=>r.left))) < 1
  }
  await page.evaluate(()=>{
    const grid = document.querySelector('#sample > .grid')
    grid.style.rowGap = '36px'
    grid.style.marginTop = '65px'
    document.querySelector('#sample').style.minHeight = '1600px'
    scrollTo(0,80)
  })
  await page.waitForFunction(aligned)
  assert.ok(await page.evaluate(()=>scrollY>0))
  await readGrid()
  await page.evaluate(()=>{
    document.querySelector('#sample > .grid').removeAttribute('style')
    document.querySelector('#sample').style.minHeight = ''
    scrollTo(0,0)
  })
  await page.waitForFunction(aligned)
  // Only one control changes theme. Shared tracks must be copy-on-write.
  await page.evaluate(()=>document.querySelector('canvas').setAttribute('data-theme','dark'))
  await page.waitForFunction(ref=>Math.abs(pixels()[0]-ref)>ref*0.01, off[0])
  const split = await page.evaluate(()=>pixels())
  assert.ok(Math.abs(split[2]-off[0])<off[0]*0.005)
  await page.evaluate(()=>document.querySelector('canvas').removeAttribute('data-theme'))
  await page.waitForFunction(ref=>Math.abs(pixels()[0]-ref)<ref*0.005,off[0])
  await page.evaluate(()=>{ uploads.length = batches.length = 0 })
  // The pressed switch and its three peers occupy four separate
  // positions while sharing one draw and a track.
  await page.locator('[role=switch]').first().click({ delay:120 })
  await page.waitForFunction(()=>batches.includes(4))
  await page.waitForTimeout(1750)
  const on = await readGrid()
  assert.ok(on.every((n,i)=>n!==off[i]), 'Both control types should change')
  assert.equal(await page.evaluate(()=>uploads.length),0,'Moving controls must reuse both endpoints')
  // A clip on just one branch requires local output. Make sure leaving
  // the shared path restores every anchor, including the ones at rest.
  await page.evaluate(()=>{ document.querySelector('[role=switch]').parentElement.style.overflow='hidden' })
  await page.waitForFunction(()=>!document.querySelector('[data-glass-control-stage]') && pixels().every(Boolean))
  assert.ok(await page.evaluate(()=>[...document.querySelectorAll('canvas')].every(c=>c.style.visibility!=='hidden')))
  await page.evaluate(()=>{ document.querySelector('[role=switch]').parentElement.style.overflow='' })
  await page.locator('[role=switch]').first().click()
  await page.waitForFunction(()=>document.querySelector('[data-glass-control-stage]') && pixels().every(Boolean))
  await page.evaluate(()=>GlassRoam.show('Slider'))
  assert.equal(await page.locator('[data-glass-control-stage]').count(),0)
  await page.waitForFunction(()=>pixels()[0]>0)
  const track = page.locator('[data-slot=slider-track]')
  const blue = () => page.evaluate(()=>{
    const c = document.querySelector('canvas')
    const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data
    let sum = 0
    for(let i=0;i<d.length;i+=4) if(d[i+2]-d[i]>100 && d[i+3]>150) sum++
    return sum
  })
  const start = await blue()
  assert.ok(start>100)
  await page.evaluate(()=>{ uploads.length=0 })
  const box = await track.boundingBox()
  await track.click({ position:{ x:box.width*.8, y:box.height/2 } })
  await page.waitForTimeout(1100)
  assert.ok(await blue()>start*2,'Fill must follow the thumb')
  assert.equal(await page.evaluate(()=>uploads.length),0)
  await page.evaluate(()=>GlassRoam.show('Badge'))
  await page.waitForFunction(()=>pixels()[0]>0)
  await page.waitForTimeout(650)
  const ink = await page.evaluate(()=>{
    uploads.length=0
    return pixels()[0]
  })
  await page.waitForFunction(sum=>pixels()[0]!==sum,ink)
  await page.waitForTimeout(450)
  assert.ok(await page.evaluate(()=>uploads.length<5),'The ink tile should survive multiple draws')
  await page.evaluate(()=>{ uploads.length=0 })
  await page.locator('#sample button').click()
  await page.waitForFunction(()=>uploads.length>0)
  await page.waitForTimeout(350)
  assert.equal(await page.evaluate(()=>new Set(uploads).size),1,'Updating ink should reuse the backdrop')
  await page.waitForTimeout(3400)
  const asleep = await page.evaluate(()=>{uploads.length=0; return pixels()[0]})
  await page.waitForTimeout(700)
  assert.deepEqual(await page.evaluate(()=>[pixels()[0],uploads.length]),[asleep,0],'Badge must sleep after its first pass')
  await page.evaluate(()=>GlassRoam.show('Linked'))
  await page.waitForFunction(()=>pixels().filter(Boolean).length>=4)
  const snapshot = await page.evaluate(()=>pixels())
  await page.locator('[role=radio]').nth(1).evaluate(el=>el.click())
  await page.waitForFunction(before=>pixels().filter((v,i)=>v && v!==before[i]).length>=3, snapshot)
  await page.evaluate(()=>GlassRoam.show('Board'))
  await page.waitForFunction(()=>[...regions.values()].some(set=>set.size===6))
  const trend = await page.evaluate(()=>[...document.querySelectorAll('canvas')].map(c=>{
    const [r,,b,a] = c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data
    return a ? r-b : null
  }))
  assert.equal(trend.length,6)
  assert.ok(trend.every(Number.isFinite) && trend[0]>trend[1] && trend[0]>trend[4] && trend[4]>trend[5],
    'Each card samples its own position on the red-to-blue gradient: ' + trend)
  // A 24px allocation step can cover several spring frames. A changing
  // Y origin or height should sample different parts of one texture.
  await page.evaluate(()=>{ overscan.clear(); return GlassRoam.show('Accordion') })
  await page.waitForFunction(()=>pixels()[0]>0)
  await page.locator('[data-slot=accordion-trigger]').click()
  await page.waitForFunction(()=>[...overscan.values()].some(crops=>crops.size>=3))
  await page.locator('[data-slot=accordion-trigger]').click()
  await page.waitForTimeout(900)
  assert.equal(await page.locator('[data-slot=accordion-trigger]').getAttribute('aria-expanded'),'false')
  await page.evaluate(()=>GlassRoam.show('Menu'))
  await page.locator('button').first().click()
  await page.waitForFunction(()=>[...document.querySelectorAll('[data-glass-popup] canvas')].some(c=>
    c.width>1 && c.height>1 && c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(n=>n)))
  await page.keyboard.press('Escape')
  await page.waitForFunction(()=>!document.querySelector('[role=menu]'))
  await page.evaluate(()=>GlassRoam.show('Tabs'))
  await page.waitForTimeout(400)
  for (const i of [1,2,0]) {
    await page.locator('[role=radio]').nth(i).evaluate(el=>el.click())
    await page.waitForTimeout(120)
  }
  await page.waitForFunction(()=>document.querySelector('[role=radio]').getAttribute('aria-checked')==='true' &&
    [...document.querySelectorAll('canvas')].every(c=>!c.style.transform && !c.getAnimations().length))
  await page.evaluate(()=>{ uploads.length=0; sheetUV.clear(); return GlassRoam.show('Roam') })
  await page.waitForFunction(()=>document.querySelectorAll('.glass-carousel [data-glass-ready]').length===3 && sheetUV.size>0)
  await page.waitForTimeout(1300)
  const sheetCount = () => page.evaluate(()=>uploads.filter(c=>c.width>1000 && c.width>3*c.height).length)
  const initial = await sheetCount()
  assert.ok(initial>0,'Both arrows must sample a real shared atlas')
  await page.locator('.glass-carousel-arrow.is-next').click()
  await page.waitForFunction(()=>sheetUV.size>4)
  await page.waitForTimeout(950)
  assert.equal(await sheetCount(), initial, 'Moving must not reupload the slide images')
  await page.evaluate(()=>document.querySelector('.glass-carousel-face svg path').setAttribute('fill','red'))
  await page.waitForFunction(n=>uploads.filter(c=>c.width>1000 && c.width>3*c.height).length>n,initial)
  const changed = await sheetCount()
  await page.evaluate(()=>document.documentElement.setAttribute('data-theme','dark'))
  await page.waitForFunction(n=>uploads.filter(c=>c.width>1000 && c.width>3*c.height).length>n,changed)
  await page.evaluate(()=>document.documentElement.removeAttribute('data-theme'))
  await page.locator('header [role=radio]').nth(1).click()
  await page.waitForTimeout(4950)
  assert.ok(await page.evaluate(()=>!document.querySelector('[data-glass-slide=spinner] [data-glass-spin]')))
  // Scroll timelines may report "running" while stationary. Only time-driven
  // animations tick continuously with no input.
  const activeTimers = await page.evaluate(()=>document.getAnimations()
    .filter(a=>a.playState==='running' && a.timeline===document.timeline).map(a=>a.animationName))
  assert.deepEqual(activeTimers,[],'Pack must not run invisible animations')
  await page.evaluate(()=>document.dispatchEvent(new Event('pause')))
  await page.evaluate(()=>{uploads.length=0;document.querySelector('header [role=radio]').click()})
  await page.waitForTimeout(350)
  assert.equal(await page.evaluate(()=>uploads.length),0)
  await page.evaluate(()=>document.dispatchEvent(new Event('resume')))
  await page.waitForFunction(()=>uploads.length>0)
  assert.deepEqual(errors,[])
  console.log('Verified WebGL2 stage and local fallback, instanced controls, slider fill, scrolling ink, accordion texture reuse, popup, shared UVs, gradient orientation and interrupted tab transitions.')
} finally {
  await browser.close()
}
