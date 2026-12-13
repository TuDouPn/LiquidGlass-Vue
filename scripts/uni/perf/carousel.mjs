import { appendFileSync } from 'node:fs'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { setTimeout as delay } from 'node:timers/promises'
import { presentation } from './present.mjs'
import { withBench } from './webview.mjs'

const [port, output, cycles='3', ...cases] = process.argv.slice(2)
if (!port || !output) throw Error('Expected USB port, output JSONL file and optional cycle count')

const paced = process.env.GLASS_PACED === '1'
const arrows = process.env.GLASS_ARROW_TRACE === '1'
const actions = arrows ? Array(6).fill(['next','previous']).flat() : ['next','left','previous','right']
// Opt-in native Android input. Unlike sparse CDP samples this lets the input
// dispatcher deliver intermediate motion events at the device's own cadence.
const nativeSwipe = process.env.GLASS_ANDROID_SWIPE === '1'
const exec = promisify(execFile)
async function androidSwipe(run, from, to) {
  if (!process.env.ANDROID_SERIAL) throw Error('Select a device before using native Android input')
  const adb = async (...args) => (await exec('adb', ['-s',process.env.ANDROID_SERIAL,'shell',...args],{windowsHide:true,timeout:4000})).stdout
  const [width,height,dpr,ready] = await run(`[innerWidth,innerHeight,devicePixelRatio,!document.hidden && !!window.GlassRoam?.revision &&
    [[${from.x},${from.y}],[${to.x},${to.y}]].every(([x,y])=>!!document.elementFromPoint(x,y)?.closest('.glass-carousel-viewport'))]`)
  const screen = [...(await adb('wm','size')).matchAll(/size: (\d+)x(\d+)/g)].at(-1)
  if (!ready || !screen || Math.abs(width*dpr-Number(screen[1]))>3 ||
      Math.abs(height*dpr-Number(screen[2]))>height*dpr*0.06 ||
      !/mCurrentFocus=[^\n]*io\.dcloud\.HBuilder\/io\.dcloud\.PandoraEntryActivity/.test(await adb('dumpsys','window')))
    throw Error('Require a focused full-screen HBuilder standard base in portrait mode')
  const xy = p=>[p.x,p.y].map(x=>String(Math.round(dpr*x)))
  await adb('input','swipe', ...xy(from), ...xy(to), '550')
}
function observe(paced, trace) {
  const root = document.querySelector('.glass-carousel')
  const view = root.querySelector('.glass-carousel-viewport')
  const items = [...view.querySelectorAll('.glass-carousel-item')]
  const index = () => items.findIndex(el=>el.hasAttribute('data-active'))
  const initial = index()
  const x = view.scrollLeft
  const startX = items[initial].getBoundingClientRect().left
  const positions = []
  const frames = [], scrolls = [], touches = []
  let raf, first, release, active, paints = 0, uploads = 0, reads = 0, labels = 0
  let canvasPixels = 0
  const restore = []
  function count(proto, key, note) {
    const fn = proto[key]
    proto[key] = function (...args) {
      if (touches.length) note(this,args)
      return fn.apply(this,args)
    }
    restore.push(()=>{proto[key]=fn})
  }
  const gl = WebGL2RenderingContext.prototype, ctx = CanvasRenderingContext2D.prototype
  for (const key of ['texImage2D','texSubImage2D']) count(gl,key,(_,args)=>{
    uploads++
    if (paced) {
      // Count canvas source pixels only, not bus traffic or GPU duration.
      const c = args.at(-1)
      if (c instanceof HTMLCanvasElement) canvasPixels += c.width*c.height
    }
  })
  count(ctx,'drawImage',c=>{if (c.canvas.isConnected && root.contains(c.canvas)) paints++})
  count(ctx,'getImageData',()=>reads++)
  count(ctx,'fillText',()=>labels++)
  const down = e=>touches.push(e.timeStamp)
  const up = e=>{release=e.timeStamp}
  const scroll = ()=>{
    if (!touches.length || (!scrolls.length && Math.abs(view.scrollLeft-x)<1)) return
    scrolls.push(performance.now())
  }
  function frame() {
    const t = performance.now()
    if (touches.length) {
      if (active===undefined && index()!==initial) active=t
      // Track the actual slide, including compositor transforms, not just the
      // native scrollbar. An animation can have many rAFs after it looks still.
      const dx = startX - items[initial].getBoundingClientRect().left
      if (first===undefined && Math.abs(dx)>1) first=t
      positions.push(trace ? {
        t,dx,scroll:view.scrollLeft,clock:view.firstElementChild.getAnimations()[0]?.currentTime,
        glide:view.hasAttribute('data-glass-glide'),
      } : {t,dx})
    }
    frames.push(t)
    raf=requestAnimationFrame(frame)
  }
  addEventListener('touchstart',down,true)
  addEventListener('touchend',up,true)
  view.addEventListener('scroll',scroll)
  frame()
  window.endCarousel = () => {
    cancelAnimationFrame(raf)
    removeEventListener('touchstart',down,true)
    removeEventListener('touchend',up,true)
    view.removeEventListener('scroll',scroll)
    restore.forEach(fn=>fn())
    const start=touches[0]
    const slice=frames.slice(Math.max(0,frames.findLastIndex(t=>t<=start))).filter(t=>t<start+1000)
    const gap = a=>Math.round(Math.max(0,...a.slice(1).map((t,i)=>t-a[i])))
    const offset = t=>t===undefined ? null : Math.round(t-start)
    const end=index()
    const b=view.getBoundingClientRect(), item=items[end]?.getBoundingClientRect()
    const distance = Math.abs(positions.at(-1)?.dx ?? 0)
    const path = positions.filter(({dx})=>Math.abs(dx)>1)
    // A pending transform can expose the full scroll offset for a single
    // frame before falling back to the beginning. Flag the invalid arrow transition.
    const jumpBack = distance > 1 && positions.some(({dx}, i) =>
      i > 0 && Math.abs(positions[i-1].dx) > distance * .9 && Math.abs(dx) < distance * .3)
    const arrived = jumpBack ? path.findLastIndex(({dx})=>Math.abs(dx)<distance-2)+1
      : path.findIndex(({dx})=>Math.abs(dx)>=distance-2)
    const motion = path.slice(0,arrived+1)
    const steps = motion.map(({dx},i)=>Math.abs(dx-(motion[i-1]?.dx ?? 0)))
    const updates = motion.filter((_,i)=>steps[i]>.5)
    return {
      ok: !!(touches.length===1 && !document.hidden && end!==initial && item && Math.abs(item.left-b.left)<2 && first && distance>1 && arrived>=0),
      ...(paced && {canvasPixels}), startAt:start, initial,end,held:offset(release),first:offset(first),active:offset(active),last:offset(scrolls.at(-1)),
      fps:Math.round(1000*(slice.length-1)/(slice.at(-1)-slice[0])),gap:gap(slice),
      events:scrolls.length,scrollGap:gap(scrolls),paints,uploads,reads,labels,
      ...(trace && {path:positions.filter(p=>p.t>=start && p.t<=start+680).map(p=>[
        Math.round(p.t-start),Math.round(p.dx),Math.round(p.scroll),Math.round(p.clock??-1),+p.glide,
      ])}),
      jumpBack, moves:updates.length, motionGap:gap(updates.map(p=>p.t)),
      jump:Math.round(100*Math.max(0,...steps)/(distance || 1)), arrived:offset(motion.at(-1)?.t),
    }
  }
}

await withBench(port,async ({run,send},revision)=>{
  const sample = await presentation(send)
  await run('navigator.wakeLock?.request("screen").then(v=>{window.perfWake=v}).catch(()=>{})')
  try {
    for(let cycle=0; cycle<Number(cycles); ++cycle) for(const name of cases.length? cases : ['Carousel','Roam']) {
      if (!['Carousel','Roam'].includes(name) || await run('document.hidden')) throw Error('Check test case and foreground WebView')
      await run('GlassRoam.show('+JSON.stringify(name)+')')
      await delay(2200)
      for(const action of actions) {
        const swipe = action==='left' || action==='right'
        const selector = swipe ? '.glass-carousel-viewport' : '.glass-carousel-arrow.is-'+action
        const {x,y,width:w,height:h} = await run(`document.querySelector('${selector}').getBoundingClientRect().toJSON()`)
        await run('('+observe.toString()+')('+paced+','+arrows+')')
        await delay(60)
        const direction = action === 'left' ? 1 : -1
        const point = k => ({
          x: x + w * (swipe ? 0.5 + direction * (0.31 - 0.62 * k) : 0.5),
          y: y + h * 0.5,
        })
        const touch = (type,touchPoints)=>send('Input.dispatchTouchEvent',{type,touchPoints})
        const finish = sample?.()
        // Use absolute deadlines to keep a faster WebView from also
        // shortening the same gesture by the cumulative USB response time.
        const start = performance.now()
        if (swipe && nativeSwipe) await androidSwipe(run,point(0),point(1))
        else {
          await touch('touchStart',[point(0)])
          if (swipe) for (let i=1;i<=9;i++) {
            await delay(paced ? Math.max(0,start+55*i-performance.now()) : 20)
            await touch('touchMove',[point(i/9)])
          }
          await delay(paced && swipe ? Math.max(0,start+550-performance.now()) : 55)
          await touch('touchEnd',[])
        }
        await delay(1280)
        const data=await run('endCarousel()')
        data.present = await finish?.(data.startAt)
        const step=action==='left'||action==='next'?1:-1
        // A visible jump is a real result. Keep the sample in FPS statistics.
        data.ok &&= data.end===data.initial+step
        if (!swipe && data.jumpBack) console.warn(name,action,'jumped back during transition')
        console.log(name,action,data.ok?'ok':'failed',data.first,data.gap,data.fps,data.uploads,data.labels)
        appendFileSync(output,JSON.stringify({revision,cycle,name,action,nativeSwipe:swipe && nativeSwipe,...data})+'\n')
      }
    }
  } finally {
    await run('window.perfWake?.release()')
  }
})
