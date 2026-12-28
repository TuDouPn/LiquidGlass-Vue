// Reuse the previous cross-framework fixture with the pinned upstream source.
// Run from the repository root. See README for setup.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
const out = 'perf/out/dec28'
const root = out + '/cross'
const upstream = out + '/react'
assert.equal(execFileSync('git', ['-C', upstream, 'rev-parse', 'HEAD'], {encoding:'utf8'}).trim(),
  '64e81488d06060c6e5d3a4625a25d8fcf31afc0b')
mkdirSync(root, { recursive: true })
cpSync('perf/results/overall-vue-090-react-404-20261226/cross/fixture', root, { recursive: true })
cpSync(upstream+'/src/components/liquid-glass', root+'/react/src/components/liquid-glass', {recursive:true})
function patch(name, edits) {
  const file = root + '/' + name
  let s = readFileSync(file, 'utf8')
  for (const [before, after] of edits) {
    assert.ok(s.includes(before), name+': '+before)
    s = s.replace(before, after)
  }
  writeFileSync(file, s)
}
patch('page.css', [['@source "../base/src/components";',''], ['main.slider {','main.slider,main.sliders {']])
patch('shared.js', [["kind==='slider'?40","['slider','sliders'].includes(kind)?40"]])
patch('a.tsx', [
  ["import {GlassCard}", "import {GlassBadge} from './react/src/components/liquid-glass/glass-badge'\nimport {GlassCard}"],
  [" if(kind==='slider')", ` if(kind==='badge')return <div className="relative"><GlassBadge>New</GlassBadge></div>
 if(kind==='sliders')return Array.from({length:8},(_,i)=><RangeSlider key={i} value={v} onChange={update} label="Brightness" showValue={false}/>)
 if(kind==='checks')return Array.from({length:8},(_,i)=><Checkbox key={i} checked={v} onChange={update} label="Remember"/>)
 if(kind==='slider')`],
])
patch('App.vue', [
  ["import GlassCard", "import GlassBadge from '@glass/GlassBadge.vue'\nimport GlassCard"],
  ['<GlassSlider v-if=', `<div v-if="kind==='badge'" class="relative"><GlassBadge text="New"/></div>
<template v-else-if="kind==='sliders'"><GlassSlider v-for="i in 8" :key="i" :model-value="v" @update:model-value="update" label="Brightness" :show-value="false"/></template>
<template v-else-if="kind==='checks'"><GlassCheckbox v-for="i in 8" :key="i" :model-value="v" @update:model-value="update" label="Remember"/></template>
<GlassSlider v-else-if=`],
])
patch('build.mjs', [["['a','b','c']","['c','b']"]])
const scenarios = ["'slider','switch','checkbox'", "'sliders','checks','badge','slider','switch','checkbox'"]
patch('bench.mjs', [
  scenarios, ['a:5231,',''], ["?'cba':'abc'","?'bc':'cb'"],
  ["{many:'switch'", "{sliders:'slider',checks:'checkbox',badge:'button',many:'switch'"],
  ["if(slug==='cards')steps=[]", "if(slug==='cards'||slug==='badge')steps=[]"],
  ["case 'slider':return", `case 'badge':return painted[0]&&m['idle.draws']>0
 case 'sliders':return rec.at(-1)===83&&rec.length>=10&&painted.filter(Boolean).length===8&&
    a.values.length===8&&a.values.every(x=>x===83)
 case 'checks':return result==='false,true'&&painted.filter(Boolean).length===8&&a.roles.filter(([k,v])=>k==='checkbox'&&v==='true').length===8
 case 'slider':return`],
  ['return {kind,viewport:', 'return {kind,values:all(\'main input[type="range"]\').map(e=>Number(e.value)),viewport:'],
])
patch('report.mjs', [
  scenarios, ['overall-vue-090-react-404-20261226/cross/', 'vue-407-20261228/cross/'],
  ["{ ab: {}, cb: {}, ca: {} }","{ cb: {} }"], ["'CBA' : 'ABC'","'BC' : 'CB'"],
  ['scenarios.length * 12','scenarios.length * 8'],
  ["'motion.active': active.length,", `'motion.active': active.length,
    'motion.totalCopyMs': ['g2d.drawImageGL','g2d.drawImage','g2d.transferGL','g2d.closeGL'].reduce((t,k)=>t+(w.ms[k]??0),0),`],
])
// Match input to the first visible control, including 2D-to-2D copies.
function feedback() {
  const events = window.feedback = []
  const canvas = document.querySelector('main canvas')
  if (!canvas) return
  for (const type of ['pointerdown','pointermove','pointerup']) {
    addEventListener(type, e => events.push({type, at:e.timeStamp, received:performance.now()}), {capture:true, passive:true})
  }
  const proto = CanvasRenderingContext2D.prototype
  const draw = proto.drawImage
  let next = 0
  proto.drawImage = function (...args) {
    const result = draw.apply(this,args)
    if (this.canvas === canvas && next < events.length) {
      const now = performance.now()
      while (next < events.length) events[next++].copied = now
    }
    return result
  }
}
patch('bench.mjs', [
  ["import {pageOf}", "import {median,quantile} from '../../../kit/stats.mjs'\nimport {pageOf}"],
  ["await tab.evaluate('window.before=state()')", `await tab.evaluate('window.before=state()')
   if(['slider','sliders','switch','many','checks','checkbox'].includes(slug))await tab.evaluate('('+(${feedback.toString()})+')()')`],
  ['return {before:window.before', 'return {feedback:window.feedback,before:window.before'],
  ['const ok=valid', `if(r.extra.feedback){
       const events=r.extra.feedback
       const moves=events.filter(e=>e.type==='pointermove')
       if(events[0]?.type!=='pointerdown'||!events[0].copied)throw Error('missing first paint')
       m.downToCopy=events[0].copied-events[0].at
       if(name.startsWith('slider')){
         if(!moves.length||moves.some(e=>!e.copied))throw Error('missing drag paint')
         const delays=moves.map(e=>e.copied-e.at)
         m.moveToCopy=median(delays)
         m.moveP95=quantile(delays,.95)
       }
     }
     const ok=valid`],
])
