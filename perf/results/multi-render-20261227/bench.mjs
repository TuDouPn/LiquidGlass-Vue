// Production fixture from perf/fixtures/controls, served via pair.mjs.
// Include peer-to-peer canvas copies, not just draws from the GL context.
import {runOnce,measuresOf} from '../../kit/measure.mjs'
import {GPU_PROBE} from '../../kit/gpu.mjs'
import {compare,median,quantile} from '../../kit/stats.mjs'
import {pageOf} from '../../kit/pages.mjs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'

function watchOutputs(index){
  const ctx=CanvasRenderingContext2D.prototype,copy=ctx.drawImage
  const first=new Map(),inputs=[]
  let canvas,id,pending=0,firstPending=-1,tail
  for(const type of ['pointerdown','pointermove','pointerup','pointercancel']){
    window.addEventListener(type,e=>{
      if(!e.isTrusted)return
      if(type==='pointerdown'){
        canvas=document.querySelectorAll('main canvas')[index]
        id=e.pointerId
      }
      if(id!==e.pointerId)return
      inputs.push({type,t:e.timeStamp,received:performance.now()})
      if(type==='pointerup'||type==='pointercancel')id=undefined
    },{capture:true,passive:true})
  }
  ctx.drawImage=function(...args){
    const result=copy.apply(this,args)
    if(this.canvas.isConnected){
      if(!first.has(this.canvas))first.set(this.canvas,performance.now())
      if(this.canvas===canvas&&pending<inputs.length){
        const now=performance.now()
        firstPending=pending
        // rAF callbacks run to completion. Include all later copies in
        // this same renderer callback before the next microtask runs.
        queueMicrotask(()=>{
          for(let i=firstPending;i<pending;i++)inputs[i].tail=tail
          firstPending=-1
        })
        while(pending<inputs.length)inputs[pending++].end=now
      }
      if(firstPending!==-1)tail=performance.now()
    }
    return result
  }
  window.outputs=()=>({
    initial:[...document.querySelectorAll('main canvas')].map(c=>first.get(c)),
    inputs,changes,values:[...document.querySelectorAll('main input[type=range]')].map(i=>Number(i.value)),
    checked:document.querySelectorAll('[aria-checked=true]').length,
    ready:[...document.querySelectorAll('main canvas')].every(c=>c.width&&c.height&&c.style.visibility!=='hidden')
  })
}
const [folder,...args]=process.argv.slice(2)
const verify=args.includes('--verify')
for(const id of args.filter(n=>n!=='--verify')){
 const gpu=id==='gpu', one=id==='one', cold=id==='cold', slider=gpu||one||cold, slug=slider?'slider':id
 const count=cold?30:8
 const page={...pageOf(slug),path:'/components/'+slug+'?count='+count+(one?'':'&sync'),settle:cold?2600:450,after:cold?200:slider?4500:2600}
 const [action,target,...rest]=page.steps[0]
 page.steps=cold?[]:[[action,{...target,nth:one?7:0},...rest]]
 page.prepare=tab=>tab.waitFor('outputs().initial.length==='+count+' && outputs().initial.every(Boolean) && outputs().ready',20000)
 const sets={a:[],b:[]}
 for(let i=0;i<4;i++)for(const side of i%2?'ba':'ab'){
   const url='http://127.0.0.1:'+(side==='a'?5221:5222)
   const file=join(folder,id+'-'+i+side+'.json.gz')
   const row=verify?JSON.parse(gunzipSync(readFileSync(file))):await runOnce({
     url,page,dpr:2,cpu:6,idleMs:450,
     inject:['('+watchOutputs+')('+(one?7:0)+')',...(gpu?[GPU_PROBE]:[])],
     extra:gpu?'(async()=>{for(let i=0;i<150&&__gpu.dump().ctx.some(c=>c.left);i++)await new Promise(requestAnimationFrame);return {...outputs(),timers:__gpu.dump()}})()':'outputs()'
   })
   if(!verify)writeFileSync(file,gzipSync(JSON.stringify(row)))
   assert.equal(row.url,url)
   assert.ok(!row.dump.hidden&&row.dpr===2&&row.cpu===6&&row.dump.dpr===2)
   assert.deepEqual(row.dump.viewport.inner,[393,780])
   assert.equal(row.errors.length+row.log.length,0)
   assert.ok(row.dump.contexts.length===1&&row.dump.contexts[0].state==='live')
   const {initial,inputs,values,checked,changes,ready,timers}=row.extra
   assert.ok(ready&&initial.length===count&&initial.every(t=>t>0))
   const moves=inputs.slice(1,-1)
   const m=measuresOf(row)
   m.allReady=Math.max(...initial)
   m.presentationSpread=m.allReady-Math.min(...initial)
   if(cold){
     assert.equal(inputs.length+changes.length,0)
     assert.deepEqual(values,Array(count).fill(42))
     assert.ok(m.allReady<=row.dump.wins[0].t1)
     sets[side].push(Object.fromEntries(Object.entries(m).filter(([key])=>key.startsWith('load.')||['allReady','presentationSpread'].includes(key))))
     if(!verify)console.log(id,i,side,m['load.tbt'],m['load.draws'],m.allReady)
     continue
   }
   assert.equal(inputs[0].type,'pointerdown')
   assert.equal(inputs.at(-1).type,'pointerup')
   assert.ok(inputs[0].end>=inputs[0].received)
   m.downToCopy=inputs[0].end-inputs[0].t
   if(slider){
     assert.equal(values.length,8)
     const value=values[one?7:0]
     assert.ok(value>70&&changes.at(-1)===value)
     assert.deepEqual(values,Array.from({length:8},(_,j)=>one&&j!==7?42:value))
     assert.ok(moves.length>0&&moves.every(e=>e.type==='pointermove'&&e.end>=e.received))
     const waits=moves.map(e=>e.end-e.t)
     m.moveToCopy=median(waits)
     m.moveP95=quantile(waits,.95)
     if(moves.every(e=>e.tail>=e.end)){
       m.moveToLastCopy=median(moves.map(e=>e.tail-e.t))
       m.lastCopyP95=quantile(moves.map(e=>e.tail-e.t),.95)
     }
   }else{
     assert.deepEqual(changes,[true])
     assert.equal(checked,8)
   }
   if(gpu){
     const c=timers.ctx[0]
     assert.ok(c.ext&&!c.disjoint&&!c.left)
     assert.equal(c.counts['motion drawArrays'],m['motion.draws'])
     m.gpuDraw=c.sums['motion drawArrays']
     m.gpuUpload=(c.sums['motion texImage2D']??0)+(c.sums['motion texSubImage2D']??0)
     m.gpuMip=c.sums['motion generateMipmap']??0
     m.gpuSum=m.gpuDraw+m.gpuUpload+m.gpuMip
   }
   sets[side].push(m)
   if(!verify)console.log(id,i,side,changes.at(-1),moves.length,m['load.tbt'],m['load.draws'],m['motion.draws'],m['motion.mips'],m.gpuSum)
 }
 const file=join(folder,id+'.json'), result=compare(sets.a,sets.b)
 if(verify)assert.deepEqual(JSON.parse(JSON.stringify(result)),JSON.parse(readFileSync(file)))
 else writeFileSync(file,JSON.stringify(result,null,2)+'\n')
 console.log(id,'8 valid')
}
