// Standalone production GlassCards. The "visual" clock and GPU counter runs
// are deliberately separate from the real-time rAF measurements.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { launch, openTab, PHONE, sleep } from '../../../lib/cdp.mjs'
import { clockSource } from '../../../lib/clock.mjs'
import { GPU_PROBE } from '../../../kit/gpu.mjs'
import { compare, quantile } from '../../../kit/stats.mjs'

const [dir, mode = 'real', ...cases] = process.argv.slice(2)
const fixed = mode === 'visual-fixed'
const visual = mode === 'visual' || fixed, gpu = mode === 'gpu'
const rounds = mode === 'pilot' || visual ? 1 : 4
const profiles = {
  frosted: '?surface=frosted', hybrid: '?surface=hybrid', liquid: '?surface=liquid',
  live: '?surface=frosted&live', pair: '?surface=frosted&count=2', change: '?surface=frosted',
  frame: '?surface=liquid&frame', frameChange: '?surface=liquid&frame',
}
mkdirSync(dir,{recursive:true})
const save = (name, body) => writeFileSync(join(dir, name + '.json'), JSON.stringify(body, null, 2) + '\n')

function probe(visual) {
  // The transparent edges outside the card must not widen Chrome's layout
  // viewport. Like the component demos, clip this overscan at the page edge.
  document.addEventListener('DOMContentLoaded', () => {
    document.documentElement.style.overflowX = document.body.style.overflowX = 'clip'
  }, { once: true })
  const gl = WebGL2RenderingContext.prototype
  const locations = new WeakSet()
  const contexts = new Set()
  const metrics = () => ({ frost: 0, draws: 0, copies: 0, uploads: 0, mipmap: 0, last: 0 })
  let m = metrics()
  let first = 0
  const link = gl.linkProgram
  if (visual) gl.linkProgram = function (program) {
    link.call(this, program)
    if (!this.getProgramParameter(program, this.LINK_STATUS)) throw Error(this.getProgramInfoLog(program))
  }
  const location = gl.getUniformLocation
  gl.getUniformLocation = function (program, name) {
    const loc = location.call(this, program, name)
    contexts.add(this)
    if (loc && name === 'uFrostPass') locations.add(loc)
    return loc
  }
  const uniform = gl.uniform4f
  gl.uniform4f = function (loc, ...args) {
    if (locations.has(loc) && args[0] === 1) m.frost++
    return uniform.call(this, loc, ...args)
  }
  for (const [key, name] of Object.entries({ drawArrays: 'draws', texImage2D: 'uploads', texSubImage2D: 'uploads', generateMipmap: 'mipmap' })) {
    const fn = gl[key]
    gl[key] = function (...args) {
      m[name]++
      return fn.apply(this, args)
    }
  }
  const ctx = CanvasRenderingContext2D.prototype
  const draw = ctx.drawImage
  ctx.drawImage = function (source, ...args) {
    const ret = draw.call(this, source, ...args)
    if (this.canvas.isConnected && source instanceof HTMLCanvasElement) {
      m.copies++
      m.last = performance.now()
      first ||= m.last
    }
    return ret
  }
  const raf = () => new Promise(resolve => requestAnimationFrame(resolve))
  const tick = () => visual ? __clock.frame(1, 1000 / 60) : raf()
  async function pixels() {
    const result = []
    for (const c of document.querySelectorAll('main canvas')) {
      if (!c.width || !c.height) throw Error('Blank canvas')
      const tmp = new OffscreenCanvas(c.width, c.height).getContext('2d', {willReadFrequently:true})
      tmp.drawImage(c,0,0)
      const data = tmp.getImageData(0,0,c.width,c.height).data
      if (!data.some((v,i) => i%4 === 3 && v)) throw Error('Empty output')
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
      result.push([c.width,c.height,Array.from(hash,n=>n.toString(16).padStart(2,'0')).join('')])
    }
    return result
  }
  window.frost = {
    ready: () => m.copies,
    errors: () => Array.from(contexts, c => c.isContextLost() ? 'lost' : c.getError()),
    async run(name) {
      const gaps = [], frames = []
      if (visual) {
        __clock.freeze()
        await __clock.frame(120,1000 / 60)
      }
      const change = { 15:{background:'#f15764'}, 28:{width:306}, 42:{width:358}, 54:{dark:true},
        64:{blur:7}, 77:{dark:false,kind:'hybrid'}, 91:{kind:'liquid'}, 103:{kind:'frosted',width:334} }
      const frameChange = { 13:{background:'#5f86ed'}, 22:{dark:true}, 30:{width:312}, 45:{dark:false,blur:7},
        59:{tint:0}, 67:{tint:0.5,width:340}, 73:{bend:'edge'}, 88:{bend:'radial'}, 100:{dark:true,width:334} }
      const plates = Array.from(document.querySelectorAll('.plate'))
      const middle = plates.map(c=>{const r=c.getBoundingClientRect();return r.top+r.height/2})
      const start = performance.now()
      let prev = start
      m = metrics()
      performance.mark('kit:motion')
      const steps = visual ? 120 : 96
      for (let i=0; i<steps; i++) {
        if (name === 'change' && change[i]) await fixture.update(change[i])
        if (name === 'frameChange' && frameChange[i]) await fixture.update(frameChange[i])
        if (name === 'live') await fixture.update({background:'hsl(' + (i*7)%360 + ' 80% 64%)'})
        const angle = i * Math.PI / 29
        // A plain frosted card has no default cursor response. Alternate
        // press and release on its surface to exercise the actual light.
        const index = Math.floor(i / 24) % plates.length
        const event = i%24 === 0 ? 'pointerdown' : i%24 === 12 ? 'pointerup' : 'pointermove'
        plates[index].dispatchEvent(new PointerEvent(event, { pointerType:'mouse', pointerId:1, bubbles:true,
          button:0, buttons:i%24<12?1:0, clientX:196 + 124 * Math.cos(angle), clientY:middle[index] + 74 * Math.sin(angle) }))
        await tick()
        const now = performance.now()
        gaps.push(now-prev)
        prev = now
        if (visual) frames.push(await pixels())
      }
      const duration = performance.now() - start
      const stats = {...m,last:m.last-start}
      performance.mark('kit:done')
      const plate = document.querySelector('.plate')
      plate.click()
      return { first,stats,duration,gaps,frames,clicks:fixture.clicks,size:[innerWidth,innerHeight,devicePixelRatio] }
    },
    pixels,
  }
}

async function sample(name, side, id, attempt) {
  const browser = await launch()
  try {
    const info = (await browser.send('SystemInfo.getInfo')).gpu.auxAttributes.glRenderer
    assert.ok(info && !/swiftshader|llvmpipe|basic render/i.test(info))
    const inject = ['('+probe+')('+visual+')']
    if (visual) {
      const clock = clockSource({epoch:Date.UTC(2026,11,26)})
      // Freeze before the module starts. The live reflection cadence would
      // otherwise depend on the real time taken to compile the shader.
      inject.push(fixed ? clock.replace('const t0 = nNow(),','const t0 = 100,')+';window.__clock.freeze()' : clock)
    }
    if (gpu) inject.push(GPU_PROBE)
    const tab = await openTab(browser, {phone:{...PHONE,dpr:2,cpu:6},inject})
    const errors = []
    tab.on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.exception?.description??e.exceptionDetails.text))
    tab.on('Runtime.consoleAPICalled',e=>{if(['warning','error'].includes(e.type))errors.push(e.args.map(a=>a.value??a.description))})
    await tab.throttle(6)
    await tab.goto('http://127.0.0.1:'+(side==='a'?5221:5222)+'/'+profiles[name])
    if (fixed) {
      await tab.waitFor('!!window.fixture && !!document.querySelector("main canvas") && document.fonts.status === "loaded"')
      await tab.evaluate('__clock.frame(45, 1000/60)')
    }
    await tab.waitFor('window.frost?.ready() > 0 && document.fonts.status === "loaded"',90000)
    await sleep(1300)
    const row = await tab.evaluate('frost.run("'+name+'")')
    if (gpu) {
      await tab.waitFor('__gpu.dump().ctx.every(c=>!c.left)')
      row.gpu=await tab.evaluate('__gpu.dump()')
      assert.equal(row.gpu.ctx.length,1)
      for (const c of row.gpu.ctx) {
        assert.ok(c.ext && !c.left, JSON.stringify(c))
        if (c.disjoint) {
          save(id+'-discarded-'+attempt, { mode,name,side,info,row,errors,reason:'disjoint GPU timer' })
          console.log('Discarded disjoint GPU timer', id, attempt)
          return
        }
      }
    }
    const pixels = await tab.evaluate('frost.pixels()')
    const gl = await tab.evaluate('frost.errors()')
    assert.deepEqual(row.size,[393,780,2])
    assert.equal(pixels.length,name==='pair'?2:1)
    assert.deepEqual(row.clicks,[0])
    assert.deepEqual(gl,[0])
    assert.deepEqual(errors,[])
    const metrics={first:row.first,...row.stats,duration:row.duration,p95:quantile(row.gaps,.95),p99:quantile(row.gaps,.99)}
    if (gpu) {
      const ctx=row.gpu.ctx[0]
      const sums=Object.entries(ctx.sums).filter(([k])=>k.startsWith('motion '))
      metrics.drawMs=ctx.sums['motion drawArrays']??0
      metrics.totalMs=sums.reduce((s,[,v])=>s+v,0)
      assert.equal(ctx.counts['motion drawArrays'],metrics.draws)
    }
    assert.ok(metrics.copies > 20 && metrics.draws >= metrics.copies,JSON.stringify(metrics))
    if (side === 'a') assert.ok(metrics.frost > 0,JSON.stringify(metrics))
    return {mode,name,side,info,metrics,row,pixels,gl,errors}
  } finally { await browser.close() }
}
for(const name of cases.length?cases:['frosted','hybrid','live','pair']) {
  assert.ok(profiles[name])
  const runs={a:[],b:[]}
  for(let i=0;i<rounds;i++) for(const side of i%2?'ba':'ab') {
    const id = name+'-'+i+side
    let row
    for(let attempt=1;attempt<=3&&!row;attempt++)row=await sample(name,side,id,attempt)
    assert.ok(row,'GPU clock remained disjoint for '+id)
    save(id,row)
    runs[side].push(row)
    console.log(name,i,side,row.metrics.frost,row.metrics.copies,row.metrics.uploads,row.metrics.drawMs)
  }
  const comparison=compare(runs.a.map(s=>s.metrics),runs.b.map(s=>s.metrics))
  const diffs=visual?runs.a[0].row.frames.flatMap((f,i)=>JSON.stringify(f)===JSON.stringify(runs.b[0].row.frames[i])?[]:[i]):[]
  save(name,{mode,rounds,comparison,diffs})
  if(diffs.length)process.exitCode=1
}
