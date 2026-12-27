// Measure a real first press and the whole drag. Keep DOM event work and
// real callback time separate from the rAF timestamp supplied by Chrome.
import {runOnce,measuresOf} from '../../kit/measure.mjs'
import {pageOf} from '../../kit/pages.mjs'
import {compare,median,quantile} from '../../kit/stats.mjs'
import {writeFileSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {gzipSync,gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'

function watchPress(index,site){
 const host=document.querySelector(site?'.docs-primary .demo-stage':'main')
 const canvas=host.querySelectorAll('[data-slot=slider-track] canvas')[index]
 const values=()=>[...host.querySelectorAll('[role=slider]')].map(el=>Number(el.value))
 const initial=values(), events=[], first={},copy=CanvasRenderingContext2D.prototype.drawImage
 let id,next=0,from=-1,lastCopy
 window.addEventListener('pointerdown',e=>{
   if(!e.isTrusted||!host.contains(e.target))return
   id=e.pointerId
   first.stamp=e.timeStamp
   first.received=performance.now()
   events.push({type:e.type,t:first.stamp,received:first.received})
 },{capture:true,passive:true})
 window.addEventListener('pointerdown',e=>{
   if(e.pointerId===id)first.bubbled=performance.now()
 },{passive:true})
 for(const type of ['pointermove','pointerup','pointercancel'])window.addEventListener(type,e=>{
   if(e.pointerId!==id||!e.isTrusted)return
   events.push({type,t:e.timeStamp,received:performance.now()})
   if(type!=='pointermove')id=undefined
 },{capture:true,passive:true})
 CanvasRenderingContext2D.prototype.drawImage=function(...args){
   const result=copy.apply(this,args)
   if(this.canvas===canvas&&next<events.length){
     const now=performance.now()
     if(!next){
       first.copy=now
       requestAnimationFrame(ts=>{first.frameStamp=ts;first.callback=performance.now()})
     }
     from=next
     while(next<events.length)events[next++].copy=now
     queueMicrotask(()=>{
       for(let j=from;j<next;j++)events[j].end=lastCopy
       from=-1
     })
   }
   if(from!==-1&&this.canvas.isConnected)lastCopy=performance.now()
   return result
 }
 window.result=()=>({first,events,initial,values:values(),connected:canvas.isConnected,changes:window.changes})
}
const [folder,...args]=process.argv.slice(2)
const verify=args.includes('--verify')
for(const id of args.filter(s=>s!=='--verify')){
 const site=id==='site',one=id==='one',many=id==='many',count=one||many?8:1,index=one?7:0
 const page={...pageOf('slider')}
 if(!site){
   page.settle=450
   if(count>1){page.path+='?count=8'+(many?'&sync':'');page.after=4500}
 }
 const [action,target,...rest]=page.steps[0]
 page.steps=[[action,{...target,nth:index},...rest]]
 page.prepare=async tab=>{
   await tab.waitFor('Array.from(document.querySelectorAll("'+(site?'.docs-primary .demo-stage':'main')+' [data-slot=slider-track] canvas")).filter(c=>c.width>0 && c.style.visibility!=="hidden").length==='+count,20000)
   await tab.evaluate('('+watchPress+')('+index+','+site+')')
 }
 const sets={a:[],b:[]}
 for(let round=0;round<4;round++)for(const side of round%2?'ba':'ab'){
   const url='http://127.0.0.1:'+(side==='a'?5221:5222)
   const file=join(folder,id+'-'+round+side+'.json.gz')
   const row=verify?JSON.parse(gunzipSync(readFileSync(file))):await runOnce({url,page,cpu:6,dpr:2,idleMs:site?3000:450,extra:'result()'})
   if(!verify)writeFileSync(file,gzipSync(JSON.stringify(row)))
   assert.equal(url,row.url)
   assert.ok(!row.dump.hidden&&row.cpu===6&&row.dpr===2&&row.dump.dpr===2)
   assert.deepEqual(row.dump.viewport.inner,[393,780])
   assert.ok(row.dump.contexts.length&&row.dump.contexts.every(c=>c.state==='live'))
   assert.deepEqual(row.errors,[])
   assert.deepEqual(row.log,[])
   const {first,events,initial,values,connected}=row.extra
   assert.ok(connected)
   assert.deepEqual(initial,Array(count).fill(site?40:42))
   assert.deepEqual(values,Array.from({length:count},(_,i)=>site?83:many||i===index?85:42))
   assert.equal(events[0].type,'pointerdown')
   assert.equal(events.at(-1).type,'pointerup')
   assert.ok(events.every(e=>e.copy>=e.received&&e.end>=e.copy))
   assert.ok(first.bubbled>=first.received&&first.callback>=first.copy)
   const moves=events.slice(1,-1)
   assert.ok(moves.length&&moves.every(e=>e.type==='pointermove'))
   const m=measuresOf(row)
   Object.assign(m,{
     downToCopy:first.copy-first.stamp,
     receivedToCopy:first.copy-first.received,
     dispatchMs:first.bubbled-first.received,
     downToLastCopy:events[0].end-first.stamp,
     downToCallback:first.callback-first.stamp,
     moveToCopy:median(moves.map(e=>e.copy-e.t)),
     moveP95:quantile(moves.map(e=>e.copy-e.t),.95),
     moveToLastCopy:median(moves.map(e=>e.end-e.t)),
     lastCopyP95:quantile(moves.map(e=>e.end-e.t),.95)
   })
   sets[side].push(m)
   if(!verify)console.log(id,round,side,moves.length,values[index],...[m.downToCopy,m.downToCallback,m.dispatchMs,m.moveToCopy].map(v=>v.toFixed(2)))
 }
 const out=join(folder,id+'.json'), stats=compare(sets.a,sets.b)
 if(verify)assert.deepEqual(JSON.parse(JSON.stringify(stats)),JSON.parse(readFileSync(out)))
 else writeFileSync(out,JSON.stringify(stats,null,2)+'\n')
 console.log(id,'8 valid')
}
