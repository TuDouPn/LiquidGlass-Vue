import {runOnce,measuresOf} from '../../kit/measure.mjs'
import {pageOf} from '../../kit/pages.mjs'
import {compare,median,quantile} from '../../kit/stats.mjs'
import {GPU_PROBE} from '../../kit/gpu.mjs'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import assert from 'node:assert/strict'

function observe(site){
  const root=document.querySelector(site?'.docs-primary .demo-stage':'main')
  const canvas=root.querySelector('[data-slot=slider-track] canvas')
  const input=root.querySelector('[role=slider]')
  const initial=Number(input.value),events=[],copies=[]
  let id,next=0
  for(const type of ['pointerdown','pointermove','pointerup','pointercancel']){
    window.addEventListener(type,e=>{
      if(!e.isTrusted)return
      if(type==='pointerdown'&&root.contains(e.target))id=e.pointerId
      if(id!==e.pointerId)return
      events.push({type,stamp:e.timeStamp,received:performance.now(),x:e.clientX})
      if(type==='pointerup'||type==='pointercancel')id=undefined
    },{capture:true,passive:true})
  }
  const ctx=canvas.getContext('2d'),draw=ctx.drawImage
  ctx.drawImage=function(...args){
    const t=performance.now()
    const result=draw.apply(this,args)
    const submitted=performance.now()
    if(__kit.win.name==='motion'){
      copies.push([submitted,submitted-t,args[7]*args[8]])
      while(next<events.length)events[next++].submitted=submitted
    }
    return result
  }
  window.report=()=>({initial,value:Number(input.value),events,copies,connected:canvas.isConnected,
    values:[...root.querySelectorAll('[role=slider]')].map(el=>Number(el.value)),changes:window.changes})
}
// Query timers and inspect the requested mip depth in a separate run.
function levels(){
  const get=HTMLCanvasElement.prototype.getContext
  window.levels=[]
  HTMLCanvasElement.prototype.getContext=function(...args){
    const gl=get.apply(this,args)
    if(args[0]==='webgl2'&&gl&&!gl.measuredLevels){
      gl.measuredLevels=true
      let bound
      const limits=new Map()
      const bind=gl.bindTexture, param=gl.texParameteri, mip=gl.generateMipmap
      gl.bindTexture=function(target,texture){bound=texture;return bind.call(this,target,texture)}
      gl.texParameteri=function(t,p,v){if(p===gl.TEXTURE_MAX_LEVEL)limits.set(bound,v);return param.call(this,t,p,v)}
      gl.generateMipmap=function(t){
        if(__kit.win.name==='motion')window.levels.push(limits.get(bound)??1000)
        return mip.call(this,t)
      }
    }
    return gl
  }
}
const [folder,...args]=process.argv.slice(2)
const check=args.includes('--verify')
mkdirSync(folder,{recursive:true})
for(const name of args.filter(n=>!n.startsWith('--'))){
  const site=name==='site',gpu=name.startsWith('gpu'),many=name==='many'
  const dpr=name==='gpu1'?1:2
  const page={...pageOf('slider')}
  if(!site){
    page.settle=450
    if(many){page.path+='?count=8&sync';page.after=4500}
  }
  page.prepare=async tab=>{
    await tab.waitFor("document.querySelector('[data-slot=slider-track] canvas')?.width>0",20000)
    await tab.evaluate('('+observe+')('+site+')')
  }
  const sets={a:[],b:[]}
  for(let i=0;i<4;i++)for(const side of i%2?'ba':'ab'){
    const url='http://127.0.0.1:'+(side==='a'?5221:5222)
    const file=join(folder,name+'-'+i+side+'.json.gz')
    const row=check?JSON.parse(gunzipSync(readFileSync(file))):await runOnce({url,page,cpu:6,dpr,idleMs:site?3000:450,
      inject:gpu?[GPU_PROBE,'('+levels+')()']:[],
      extra:gpu?'(async()=>{for(let i=0;i<120&&__gpu.dump().ctx.some(c=>c.left);i++)await new Promise(requestAnimationFrame);return {...report(),gpu:__gpu.dump(),levels}})()':'report()'})
    if(!check)writeFileSync(file,gzipSync(JSON.stringify(row)))
    assert.equal(row.url,url)
    assert.deepEqual(row.errors,[])
    assert.deepEqual(row.log,[])
    assert.ok(!row.dump.hidden&&row.cpu===6&&row.dpr===dpr&&row.dump.dpr===dpr)
    assert.deepEqual(row.dump.viewport.inner,[393,780])
    assert.ok(row.dump.contexts.length&&row.dump.contexts.every(c=>c.state==='live'))
    const {events,initial,value,connected,copies,values,changes}=row.extra
    assert.ok(connected&&copies.length>0&&initial===(site?40:42)&&value>70)
    if(!site){
      assert.deepEqual(values,Array(many?8:1).fill(value))
      assert.ok(changes.length>1&&changes.at(-1)===value)
    }
    assert.equal(events[0].type,'pointerdown')
    assert.equal(events.at(-1).type,'pointerup')
    const moves=events.slice(1,-1)
    assert.ok(moves.length&&moves.every(e=>e.type==='pointermove'))
    assert.ok(events.every(e=>e.submitted>=e.received))
    const m=measuresOf(row), waits=moves.map(e=>e.submitted-e.stamp)
    const w=row.dump.wins.find(x=>x.name==='motion')
    const gaps=w.frames.filter(f=>f.n['g2d.drawImageGL']).map(f=>f.gap)
    Object.assign(m,{downToCopy:events[0].submitted-events[0].stamp,moveToCopy:median(waits),moveP95:quantile(waits,.95),
      moveToCapture:median(moves.map(e=>e.received-e.stamp)),captureToCopy:median(moves.map(e=>e.submitted-e.received)),
      activeP95:quantile(gaps,.95),targetCopies:copies.length,targetMP:copies.reduce((s,c)=>s+c[2],0)/1e6,
      targetCopyMs:copies.reduce((s,c)=>s+c[1],0),targetPxEach:median(copies.map(c=>c[2])),
      targetMeanPx:copies.reduce((s,c)=>s+c[2],0)/copies.length})
    if(gpu){
      const [ctx]=row.extra.gpu.ctx
      assert.ok(ctx.ext&&!ctx.left&&!ctx.disjoint&&row.extra.gpu.ctx.length===1)
      assert.equal(ctx.counts['motion drawArrays'],m['motion.draws'])
      assert.equal(row.extra.levels.length,m['motion.mips'])
      for(const key of ['drawArrays','generateMipmap','texSubImage2D']){
        const k='motion '+key
        m[key+'Ms']=ctx.sums[k]??0
        m[key+'Us']=m[key+'Ms']*1000/(ctx.counts[k]||1)
      }
      m.levelMean=row.extra.levels.reduce((s,v)=>s+v,0)/row.extra.levels.length
    }
    sets[side].push(m)
    if(!check)console.log(name,i,side,moves.length,value,m.moveToCopy.toFixed(2),m.targetMeanPx.toFixed(0),m['motion.mips'],m.levelMean?.toFixed(2))
  }
  const result=compare(sets.a,sets.b)
  const out=join(folder,name+'.json')
  if(check)assert.deepEqual(JSON.parse(JSON.stringify(result)),JSON.parse(readFileSync(out)))
  else writeFileSync(out,JSON.stringify(result,null,2)+'\n')
  console.log(name,'8 valid')
}
