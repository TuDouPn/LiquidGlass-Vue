// Run against the project's --bench page. Idle windows never request animation
// frames. ProcessTime covers the WebView renderer, not whole-device power.
import { appendFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { withBench } from './webview.mjs'
import { interact } from './probe.mjs'
import { scenarios } from './scenarios.mjs'

const [port,file,seconds='12', ...cases] = process.argv.slice(2)
if (!port || !file || !(+seconds >= 5)) throw Error('Expected forwarded port, JSONL file and at least 5 seconds')

const scenes = {
  Route:'Roam', Pack:'Roam', Plan:'Roam', Grid:'Grid', Linked:'Linked',
  GridTap:'Grid', MixedTap:'Linked', CarouselTap:'Roam',
}
for (const name of cases) {
  if (!Object.hasOwn(scenes,name) && !Object.hasOwn(scenarios,name)) throw Error('Unknown case: ' + name)
}

function monitor() {
  const probe = {draws:0, uploads:0, copies:0, touches:0, hidden:false}
  const restore = []
  const wrap = (proto,key,fn) => {
    const original = proto[key]
    proto[key] = function(...args) {
      fn(this)
      return original.apply(this,args)
    }
    restore.push(()=>{proto[key]=original})
  }
  const gl = WebGL2RenderingContext.prototype
  for (const k of ['drawArrays','drawArraysInstanced','drawElements','drawElementsInstanced']) wrap(gl,k,()=>probe.draws++)
  for (const k of ['texImage2D','texSubImage2D']) wrap(gl,k,()=>probe.uploads++)
  wrap(CanvasRenderingContext2D.prototype,'drawImage',ctx=>{if(ctx.canvas.isConnected)probe.copies++})
  const touch = () => { probe.touches++ }
  const hide = () => { probe.hidden = true }
  addEventListener('pointerdown',touch,true)
  document.addEventListener('visibilitychange',hide)
  window.finishEnergySample = () => {
    for(const fn of restore) fn()
    removeEventListener('pointerdown',touch,true)
    document.removeEventListener('visibilitychange',hide)
    delete window.finishEnergySample
    return {...probe, animations:document.getAnimations().filter(a=>a.playState==='running').length}
  }
}

await withBench(port,async (client,revision)=>{
  const {send,run}=client
  await send('Performance.enable')
  const metrics = async () => Object.fromEntries((await send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]))
  await run('navigator.wakeLock?.request("screen").then(lock=>{window.perfWake=lock}).catch(()=>{})')
  try {
    for(const name of cases.length ? cases : Object.keys(scenes)) {
      const active=name.endsWith('Tap')
      const scene = scenes[name] ?? name
      if(await run('document.hidden'))throw Error('Keep HBuilder in foreground')
      await run('GlassRoam.show('+JSON.stringify(scene)+')')
      if(name==='Pack'||name==='Plan'){
        await delay(900)
        await run("document.querySelectorAll('header [role=radio]')["+(name==='Pack'?1:2)+"].click()")
      }
      await delay(active?2000:4800)
      const expected = name==='Pack' ? 'pack' : name==='Plan' ? 'plan' : 'route'
      const loaded = await run(scene==='Roam'
        ? "document.querySelector('.panels>section:not([inert])')?.dataset.page"
        : "document.querySelector('#sample')?.dataset.case")
      if (loaded!==(scene==='Roam'?expected:scene)) throw Error('Unexpected test scene for '+name)
      const target=()=>run(`(()=>{
        const el=${name==='MixedTap'?"document.querySelector('#sample [role=radio][aria-checked=false]')":name==='GridTap'?"document.querySelector('#sample [role=switch]')":"document.querySelector('.glass-carousel-arrow.is-'+(document.querySelector('.glass-carousel-item').hasAttribute('data-active')?'next':'previous'))"}
        const {x,y,width:w,height:h}=el.getBoundingClientRect()
        return {x,y,w,h}
      })()`)
      const state=()=>run("document.querySelector('#sample')?.dataset.state ?? [...document.querySelectorAll('.glass-carousel-item')].findIndex(i=>i.hasAttribute('data-active'))")
      let accepted=0, result, after
      await run('('+monitor+')()')
      const before=await metrics()
      try {
        if(active)for(let i=0;i<6;i++){
          const old=await state()
          await interact(client,name,await target())
          await delay(950)
          if(old!==await state()) accepted++
        }
        else await delay(1000*Number(seconds))
        after=await metrics()
      } finally { result=await run('window.finishEnergySample()') }
      const diff=k=>after[k]-before[k]
      const ms=Math.round(diff('Timestamp')*1000)
      const cpu=Math.round(diff('ProcessTime')*1000)
      const thread=Math.round(diff('ThreadTime')*1000)
      const ok=!result.hidden && result.touches===(active?6:0) && (!active||accepted===6) && Number.isFinite(cpu)
      const row={name,revision,ok,ms,cpu,thread,task:Math.round(diff('TaskDuration')*1000),...result,accepted}
      appendFileSync(file,JSON.stringify(row)+'\n')
      console.log(name,ok,ms,cpu,thread,result.draws,result.uploads,result.animations,accepted)
    }
  } finally {
    await run("window.perfWake?.release()")
    await send('Performance.disable')
  }
})
