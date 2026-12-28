// Exercise the engine's ownership of global handlers over real WebGL context
// losses. Chromium's DOMDebugger counts native listeners, including capture.
// node perf/kit/check-engine-lifetime.mjs --src src --out perf/out/lifetime
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { resolve, join } from 'node:path'
import { parseArgs } from 'node:util'
import { build, preview } from 'vite'
import { launch, openTab, PHONE } from '../lib/cdp.mjs'

const {values} = parseArgs({options:{
  src:{type:'string',default:'src'},out:{type:'string',default:'perf/out/lifetime'}, rounds:{type:'string',default:'6'}, baseline:{type:'string'}
}})
const rounds=Number(values.rounds)
assert.ok(Number.isInteger(rounds)&&rounds>=2)
const out=resolve(values.out)
mkdirSync(out,{recursive:true})
mkdirSync('perf/out',{recursive:true})
const scratch=mkdtempSync(resolve('perf/out/engine-lifetime-'))
writeFileSync(join(scratch,'index.html'), '<meta charset="utf-8"><link rel="icon" href="data:,"><script type="module" src="/driver.js"></script>')
writeFileSync(join(scratch,'driver.js'),[
  "import { getGlassEngine } from '@engine'",
  'window.acquire = getGlassEngine',
].join('\n'))

function track(){
  const proto = HTMLCanvasElement.prototype
  const original = proto.getContext
  let current=null
  const media=window.matchMedia.bind(window)
  const targets=window.mediaTargets=[]
  window.matchMedia = q=>{
    const obj=media(q)
    if (q.includes('color-scheme')) targets.push(obj)
    return obj
  }
  proto.getContext=function(...args){
    const c=original.apply(this,args)
    if(args[0]==='webgl2'&&c)current=c
    return c
  }
  const active=new Set()
  window.MutationObserver=class extends MutationObserver{
    observe(el,o){super.observe(el,o);active.add(this)}
    disconnect(){super.disconnect();active.delete(this)}
  }
  window.countObservers=()=>active.size
  let owner
  window.start=()=>{
    const old=owner
    owner=window.acquire()
    return {ok:!!owner && old!==owner && current && !current.isContextLost(), extension:!!current?.getExtension('WEBGL_lose_context')}
  }
  window.retire=async()=>{
    let frames=0
    const lost=new Promise(ok=>current.canvas.addEventListener('webglcontextlost',()=>ok(),{once:true}))
    current.getExtension('WEBGL_lose_context').loseContext()
    await lost
    // Drivers may be started even on a lost engine. The CSS fallback must
    // reach the same state without keeping the old window listeners.
    await Promise.race([
      new Promise(ok=>owner.drive(()=>{if(++frames===5){ok();return false}return true})),
      new Promise((_,fail)=>setTimeout(()=>fail(Error('CSS driver stopped')),3500))
    ])
    return {frames,lost:current.isContextLost()}
  }
}
async function count(tab){
  const wide=await tab.evaluate('mediaTargets.length')
  const scopes=['window','document.documentElement',...Array.from({length:wide},(_,i)=>'mediaTargets['+i+']')]
  const byType={}
  let total=0
  for (const expression of scopes){
    const {result}=await tab.send('Runtime.evaluate',{expression,objectGroup:'listener-sample'})
    const {listeners}=await tab.send('DOMDebugger.getEventListeners',{objectId:result.objectId,depth:0})
    for(const l of listeners){
      const key=expression.split('[')[0]+'.'+l.type
      byType[key]=(byType[key]??0)+1
      total++
    }
  }
  await tab.send('Runtime.releaseObjectGroup',{objectGroup:'listener-sample'})
  return {total,byType,observers:await tab.evaluate('countObservers()')}
}
async function check(src,side){
  const outDir=join(scratch,side)
  const conf={configFile:false,root:scratch,publicDir:false,logLevel:'error',
    resolve:{alias:{'@engine':resolve(src,'components/upstream/engine.ts').replaceAll('\\','/')}},
    build:{outDir,emptyOutDir:false}}
  await build(conf)
  const server=await preview({...conf, preview:{host:'127.0.0.1',port:0}})
  let browser
  try{
    browser=await launch()
    const tab=await openTab(browser,{phone:{...PHONE,dpr:2},inject:['('+track+')()']})
    const errors=[]
    tab.on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.exception?.description??e.exceptionDetails.text))
    tab.on('Runtime.consoleAPICalled',e=>{if(e.type==='error')errors.push(e.args.map(a=>a.value??a.description))})
    await tab.goto(server.resolvedUrls.local[0])
    await tab.waitFor('typeof window.acquire==="function"')
    const first=await count(tab)
    const rows=[]
    for(let i=0;i<rounds;i++){
      const start=await tab.evaluate('start()')
      assert.ok(start.ok&&start.extension)
      const active=await count(tab)
      const result=await tab.evaluate('retire()')
      const released=await count(tab)
      rows.push({active,result,released})
      console.log(side,i+1,active.total,released.total,released.observers,result.frames)
      assert.ok(active.total>first.total&&active.observers>first.observers)
      assert.deepEqual(result,{frames:5,lost:true})
    }
    const ok=!errors.length&&rows.every(r=>r.released.total===first.total&&r.released.observers===first.observers)
    writeFileSync(join(out,side+'.json'),JSON.stringify({src,first,rows,errors,ok},null,2)+'\n')
    assert.deepEqual(errors,[])
    if(side==='candidate')assert.ok(ok,'A retired engine retained subscriptions')
  }finally{await browser?.close();await server.close()}
}
if(values.baseline)await check(values.baseline,'baseline')
await check(values.src,'candidate')
