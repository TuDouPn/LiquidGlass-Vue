// Run separately from timing. Exercise two alternating colours, then split
// one control from each group after several shared partial updates.
import { launch, openTab, PHONE } from '../../lib/cdp.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

function install() {
  // Advance all callbacks in the same browser frame by the same fixed spring step.
  const raf = window.requestAnimationFrame.bind(window)
  let prev, time = 1000
  window.requestAnimationFrame = fn => raf(t => {
    if (t !== prev) { prev = t; time += 1000 / 60 }
    fn(time)
  })
  let gl, stats
  const gpu = WebGL2RenderingContext.prototype, ctx = CanvasRenderingContext2D.prototype
  const draw = gpu.drawArrays, copy = ctx.drawImage
  window.resetCounts = () => stats = { draws: 0, copies: 0, maxCopies: 0, sizes: [], run: 0 }
  resetCounts()
  gpu.drawArrays = function(...args) {
    gl = this
    stats.draws++
    stats.run = 0
    const size = this.drawingBufferWidth + 'x' + this.drawingBufferHeight
    if (!stats.sizes.includes(size)) stats.sizes.push(size)
    return draw.apply(this,args)
  }
  ctx.drawImage = function(src,...args) {
    if (gl && src === gl.canvas && this.canvas.isConnected) {
      stats.copies++
      stats.maxCopies = Math.max(stats.maxCopies, ++stats.run)
    }
    return copy.call(this,src,...args)
  }
  window.sample = async (values) => {
    resetCounts()
    values.forEach((v,i) => { controls[i].value = v })
    let last = 0, idle = 0
    for (let i=0; i<1500; i++) {
      await new Promise(requestAnimationFrame)
      if (stats.copies && last === stats.copies) idle++
      else idle = 0
      if (idle >= 8) break
      last = stats.copies
    }
    if (!stats.draws || idle < 8) throw Error('controls did not settle')
    const hashes = []
    for (const c of document.querySelectorAll('main canvas')) {
      const raw = await crypto.subtle.digest('SHA-256',await (await new Promise(ok=>c.toBlob(ok))).arrayBuffer())
      hashes.push([...new Uint8Array(raw)].map(v=>v.toString(16).padStart(2,'0')).join(''))
    }
    return { ...stats, hashes, lost:gl.isContextLost(), error:gl.getError() }
  }
}
const builds = JSON.parse(readFileSync(new URL('ab/builds.json',import.meta.url)))
const results = {}
for (const slug of ['checkbox','slider','switch']) {
  const sides = results[slug] = {}
  for (const side of ['a','b']) {
    const browser = await launch()
    try {
      // Only expose the isolated fixture's values and alternate the accent.
      const patch = [{file:'/'+Object.keys(builds[side]).find(p=>p.startsWith('assets/index-') && p.endsWith('.js')),replace:[['return()=>e.map((t,n)=>Mt(nv,{key:n,',
        'window.controls=e;return()=>e.map((t,n)=>Mt(nv,{key:n,color:n%2?"#9389DD":"#267CDD",']]}]
      const tab = await openTab(browser,{phone:{...PHONE,dpr:2},inject:['('+install+')()'],patch})
      const errors = []
      tab.on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.text))
      tab.on('Runtime.consoleAPICalled',e=>{if(e.type==='error'||e.type==='warning')errors.push(e.args.map(a=>a.value))})
      await tab.goto('http://127.0.0.1:'+(side==='a'?5221:5222)+'/components/'+slug+'?count=8')
      await tab.waitFor('window.controls?.length===8 && [...document.querySelectorAll("main canvas")].every(c=>c.width>0 && c.style.visibility!=="hidden")')
      await tab.evaluate('(async()=>{for(let i=0;i<12;i++)await new Promise(requestAnimationFrame)})()')
      const list = sides[side] = []
      for (const step of [0,1,2]) {
        const values=Array.from({length:8},(_,i)=>slug==='slider'
          ? [84,i===4?18:i===5?32:84,46][step]
          : [true,i!==4&&i!==5,false][step])
        const result=await tab.evaluate('sample('+JSON.stringify(values)+')')
        assert.equal(result.hashes.length,8)
        assert.ok(!result.lost && result.error===0)
        list.push(result)
      }
      console.log(slug,side,list.map(x=>[x.draws,x.copies,x.maxCopies,x.sizes,new Set(x.hashes).size]))
      assert.deepEqual(errors,[])
    } finally { await browser.close() }
  }
}
writeFileSync(new URL('groups.json',import.meta.url),JSON.stringify(results,null,2)+'\n')
for (const {a,b} of Object.values(results)) {
  assert.ok(b[0].maxCopies>=4)
  for (const [i,row] of b.entries()) {
    assert.deepEqual(row.hashes,a[i].hashes)
    assert.deepEqual(row.sizes,a[i].sizes)
  }
}



