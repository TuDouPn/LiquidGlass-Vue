// Focused engine check. Pass the saved pre-change engine.ts as argv[2].
// Compiles the same fixture twice. Readbacks here are excluded from timing.
import {build,preview} from 'vite'
import {resolve,join} from 'node:path'
import {writeFileSync,readFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {launch,openTab,PHONE} from '../../lib/cdp.mjs'
import {decodePng} from '../../lib/png.mjs'
const root=resolve('perf/out/shader-combinations/matrix')
const engine=resolve('src/components/upstream/engine.ts').replaceAll('\\','/')
const old=readFileSync(process.argv[2],'utf8')
mkdirSync(root,{recursive:true})
writeFileSync(join(root,'index.html'),'<link rel="icon" href="data:,"><script type="module" src="/main.js"></script>')
writeFileSync(join(root,'main.js'),`
import {getGlassEngine} from '@engine'
import {faceOf,frameOf} from '@surface'
const drop={x:46,r:9,k:12}, blob={x:47,y:0,hx:15,hy:12,k:11,r:7}
const face=faceOf('hybrid',64,38,false), frame=frameOf(false)
const tab={lift:0.85,size:1,zoom:1.05,dark:false}, radial=0.02
const cases=[
  ['tab',{face},{tab}],
  ['partial',{face},{part:true}],
  ['bare',{},{}],
  ['bend',{face},{bezel:{depth:7,bend:2,zoom:1.05}}],
  ['drop',{droplet:drop},{}],
  ['pair',{blob},{}],
  ['drop-face',{droplet:drop,face},{}],
  ['bridge',{blob,frame},{}],
  ['frame',{frame},{radial}],
  ['card',{face:{...face,squircle:true}},{}],
  ['shaped',{frame,face,band:5},{radial}],
  ['compound',{droplet:drop,blob,face},{radial}],
  ['liquid-compound',{droplet:drop,blob},{radial}],
  ['framed-compound',{droplet:drop,blob,frame},{radial}],
  ['partial-again',{face},{part:true}],
]
const engine=getGlassEngine()
window.variants=async()=>{
  const images={}
  for(const [name,over,params] of cases){
    const canvas=document.createElement('canvas')
    document.body.appendChild(canvas)
    const ctx=canvas.getContext('2d')
    const refraction={refract:10,magnify:0.1,dispersion:0.08,blurCenter:0.32,blurEdge:1.4,frost:0.1,
      paint(back){back.fillStyle='#447acc';back.fillRect(0,0,160,84);back.fillStyle='#e6ad32';back.fillRect(60,20,62,50)},...params}
    const m={width:160,height:84,cx:72,cy:42,hx:32,hy:19,radius:13,bodyX:0,bevel:9,
      shadow:0.15,shadowSoftness:6,shadowOffset:2,strength:1,surface:[0.8,0.8,0.8],color:[0.8,0.6,0.5],
      edgeClear:0,unit:1,screenX:72,screenY:42,cursorLight:false,top:0,left:0,refraction,...over}
    let view
    await new Promise((ok,fail)=>{
      const timer=setTimeout(()=>fail(Error(name+' timed out')),30000)
      view={canvas,ctx,button:false,dirty:true,visible:true,step:()=>false,lens:()=>m,
        drawn:()=>{clearTimeout(timer);ok()},lost:()=>fail(Error(name+' failed'))}
      engine.add(view)
    })
    images[name]=canvas.toDataURL().split(',')[1]
    engine.remove(view)
    canvas.remove()
  }
  return {images,...report()}
}
`)
function monitor(noParallel){
  const proto=WebGL2RenderingContext.prototype,src=proto.shaderSource,ext=proto.getExtension
  const jobs=[],contexts=new Set()
  if(noParallel)proto.getExtension=function(key){return key==='KHR_parallel_shader_compile'?null:ext.call(this,key)}
  proto.shaderSource=function(shader,code){
    if(code.includes('uBlobShape')){
      contexts.add(this)
      jobs.push(code.split('precision highp float;')[0].match(/#define \w+/g)??[])
    }
    return src.call(this,shader,code)
  }
  window.report=()=>({jobs,gl:[...contexts].map(c=>c.isContextLost()?-1:c.getError())})
}
const output={}, baseline={}
for(const side of ['a','b','fallback']){
  const config={root,configFile:false,publicDir:false,logLevel:'error',
    resolve:{alias:{'@engine':engine,'@surface':resolve('src/components/upstream/glass-surface.ts').replaceAll('\\','/')}},
    plugins:[{name:'reference',enforce:'pre',load(id){if(side==='a' && id===engine)return old}}],
    build:{outDir:join(root,side)},preview:{host:'127.0.0.1',port:0}}
  await build(config)
  const server=await preview(config)
  const browser=await launch()
  try {
    const tab=await openTab(browser,{phone:{...PHONE,dpr:2},inject:['('+monitor+')('+(side==='fallback')+')']})
    const errors=[]
    tab.on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.text))
    tab.on('Runtime.consoleAPICalled',e=>{if(/warning|error/.test(e.type))errors.push(e.args.map(a=>a.value))})
    await tab.goto(server.resolvedUrls.local[0])
    await tab.waitFor('typeof variants==="function"')
    const {images,jobs,gl}=await tab.evaluate('variants()')
    const cases={}
    for(const [name,img] of Object.entries(images)){
      const {data}=decodePng(Buffer.from(img,'base64'))
      assert.ok(data.some((v,i)=>i%4===3 && v))
      if(side==='a')baseline[name]=data
      const before=baseline[name]
      let pixels=0,max=0
      for(let i=0;i<data.length;i+=4){
        let delta=0
        for(let c=0;c<4;c++)delta=Math.max(delta,Math.abs(data[i+c]-before[i+c]))
        if(delta)pixels++
        max=Math.max(max,delta)
      }
      cases[name]={pixels,max}
    }
    console.log(side,jobs.length,cases)
    output[side]={jobs,gl,errors,cases}
    writeFileSync(new URL('matrix.json',import.meta.url),JSON.stringify(output,null,2)+'\n')
    assert.deepEqual(gl,[0])
    assert.deepEqual(errors,[])
    if(side!=='a')assert.ok(jobs.length<=15 && jobs[0].includes('#define TAB'))
    assert.equal(images.partial,images['partial-again'])
  } finally {await browser.close();await server.close()}
}
