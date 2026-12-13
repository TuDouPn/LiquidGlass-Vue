import { setTimeout as delay } from 'node:timers/promises'

export function instrument(readState, profile = false) {
  const restore = []
  let data
  function reset() { data = {start:performance.now(), uploads:0, draws:0, reads:0, hidden:0, labels:0, ...(profile && {rects:0, styles:0, copies:0, direct:0})} }
  reset()
  function count(proto, name, mark) {
    const fn = proto[name]
    proto[name] = function(...args) {
      mark(this,args)
      return fn.apply(this, args)
    }
    restore.push(() => { proto[name] = fn })
  }
  const gl = WebGL2RenderingContext.prototype
  const ctx = CanvasRenderingContext2D.prototype
  for (const name of ['texImage2D','texSubImage2D']) count(gl, name, () => data.uploads++)
  for (const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']) count(gl, name, () => data.draws++)
  count(ctx, 'getImageData', () => data.reads++)
  count(ctx, 'fillText', (_,args) => { if (['路线','行囊','计划'].includes(args[0])) data.labels++ })
  count(ctx, 'drawImage', c => { if (c.canvas.isConnected && c.canvas.closest('section[inert]')) data.hidden++ })
  // Keep these probes out of the regular frame-rate run. Wrapping layout
  // APIs can itself affect timing, particularly on older WebViews.
  if (profile) {
    count(Element.prototype,'getBoundingClientRect',()=>data.rects++)
    count(window,'getComputedStyle',()=>data.styles++)
    count(ctx,'drawImage',c=>{ if (c.canvas.isConnected) data.copies++ })
    for (const fn of ['drawArrays','drawArraysInstanced']) count(gl,fn,g=>{
      if (g.canvas.isConnected && g.canvas.hasAttribute('data-glass-control-stage')) data.direct++
    })
  }
  const events = [], times = []
  const record = e => {
    const item = {type:e.type, at:e.timeStamp}
    events.push(item)
    requestAnimationFrame(() => setTimeout(() => {item.next = performance.now()}, 0))
  }
  const types = ['pointerdown','pointerup','click']
  types.forEach(type => addEventListener(type,record,true))
  let raf
  let response
  function frame() {
    times.push(performance.now())
    if (events.length && response===undefined && state()!==initial) {
      response = null
      setTimeout(() => { response = performance.now() },0)
    }
    raf = requestAnimationFrame(frame)
  }
  const state = readState || (() => document.querySelector('#sample')?.dataset.state || document.querySelector('.panels>section:not([inert])')?.dataset.page)
  const initial = state()
  const snapshot = () => ({...data, start:undefined, ms: Math.round(performance.now() - data.start)})
  let idle
  window.testProbe = {
    begin() {
      idle = snapshot()
      reset()
      frame()
    },
    finish(name, target) {
      cancelAnimationFrame(raf)
      restore.reverse().forEach(fn=>fn())
      types.forEach(type=>removeEventListener(type,record,true))
      const [down,up,click] = types.map(type=>events.find(e=>e.type===type))
      const stable = !document.hidden && events.filter(e=>e.type==='pointerdown').length===1
      const before = times.findLastIndex(t=>t<=down?.at)
      const frames = times.slice(Math.max(0,before)).filter(t=>t<=down?.at+800)
      const delta = e => e?.next ? Math.round(e.next-e.at) : null
      const expected = {
        Select:'[role=listbox]', Menu:'[role=menu]', DropdownMenu:'[role=menu]', SwipeList:'[data-open]',
        Toaster:'[data-slot=toast], [role=status], [role=alert]', Search:'[role=combobox]', Dialog:'[role=dialog]',
      }[name]
      let ok = expected ? !!document.querySelector(expected) : state()!==initial
      if (name==='Search') ok = document.querySelector(expected)?.value === '路'
      if (name==='Toaster') ok = document.body.innerText.includes('保存成功')
      if (name==='Roam') ok = state()===['route','pack','plan'][target]
      if (name==='Linked') ok = JSON.parse(state())[1] && JSON.parse(state())[3]===45
      if (readState) ok = !!state()
      return {
        ok:!!(ok && stable && frames.length>1 && frames.at(-1)>down.at+500), idle, ...snapshot(),
        sampleFrames: frames.length, startAt: down?.at,
        down:delta(down), up:delta(up), click:delta(click), held:up && down ? Math.round(up.at-down.at) : null,
        response:response && down ? Math.round(response-down.at) : null,
        fps:Math.round((frames.length-1)*1000/(frames.at(-1)-frames[0])),
        gap:Math.round(Math.max(...frames.slice(1).map((t,i)=>t-frames[i]))),
      }
    },
  }
}

export async function interact({send,run}, name, box) {
  const drag = {Slider:[.25,.82,0], SlideToConfirm:[.075,.95,0], SwipeList:[.58,.23,0], DateReel:[.5,.5,-75]}[name]
  const [start,end,dy] = drag || [.5,.5,0]
  const point = k => ({x:box.x + box.w*(start+(end-start)*k), y:box.y+box.h/2+dy*k})
  const touch = (type,pts) => send('Input.dispatchTouchEvent',{type,touchPoints:pts})
  await touch('touchStart',[point(0)])
  if (drag) for (let step=1; step<=6; ++step) {
    await delay(22)
    await touch('touchMove',[point(step/6)])
  }
  await delay(55)
  await touch('touchEnd',[])
  if (name==='Input'||name==='Search') {
    await delay(100)
    for (let n=0; n<10 && !await run('document.activeElement instanceof HTMLInputElement'); ++n) await delay(40)
    await send('Input.insertText',{text:'路'})
  }
}
