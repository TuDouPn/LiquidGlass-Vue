// Extra production fixture for dynamic optics, scale changes and reversals.
// Build into each disposable snapshot, then run through the paired servers.
import {build} from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwind from '@tailwindcss/vite'
import {mkdirSync,writeFileSync,copyFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {join,resolve} from 'node:path'
import {launch,openTab,PHONE,sleep} from '../../lib/cdp.mjs'
import {clockSource} from '../../lib/clock.mjs'
import assert from 'node:assert/strict'

if(process.argv[2]==='build'){
  for(const snapshot of process.argv.slice(3)){
    const root=resolve(snapshot,'perf/fixtures/optics')
    mkdirSync(root,{recursive:true})
    for(const file of ['index.html','style.css'])copyFileSync('perf/fixtures/controls/'+file,join(root,file))
    writeFileSync(join(root,'main.js'),`
      import {createApp,h,reactive} from 'vue'
      import GlassSlider from '../../../src/components/GlassSlider.vue'
      import './style.css'
      const s=window.state=reactive({value:42,options:{size:'md',name:'level'},accept:true})
      createApp({render:()=>h('form',{style:'width:310px'},[h(GlassSlider,{...s.options,modelValue:s.value,
        'onUpdate:modelValue':x=>{if(s.accept)s.value=x}})])}).mount('main')
      window.track=()=>document.querySelector('[data-slot=slider-track]')
      window.nativeValue=()=>Number(document.querySelector('[role=slider]').value)
      window.formValue=()=>new FormData(document.querySelector('form')).get('level')
    `)
    await build({root,configFile:false,publicDir:false,logLevel:'error',plugins:[vue(),tailwind()],build:{outDir:resolve(snapshot,'optics')}})
  }
  process.exit(0)
}

function install(){
  const get=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(type,...args){
    const ctx=get.call(this,type,...args)
    if(type==='webgl2')window.gl=ctx
    return ctx
  }
  // Copy only after stepping. No readback from the renderer's own canvas.
  window.snapshot=async(raw)=>{
    const c=track().querySelector('canvas')
    const ctx=new OffscreenCanvas(c.width,c.height).getContext('2d')
    ctx.drawImage(c,0,0)
    const bytes=ctx.getImageData(0,0,c.width,c.height).data
    if(!bytes.some((v,i)=>i%4===3&&v>0))throw Error('Empty canvas')
    const sum=await crypto.subtle.digest('SHA-256',bytes)
    let rgba=''
    if(raw)for(let i=0;i<bytes.length;i+=16384)rgba+=String.fromCharCode(...bytes.subarray(i,i+16384))
    return {sha:[...new Uint8Array(sum)].map(v=>v.toString(16).padStart(2,'0')).join(''),width:c.width,height:c.height,value:nativeValue(),form:formValue(),raw:raw?btoa(rgba):undefined}
  }
}
const data={},images=new Map()
const repeat=process.argv.includes('--repeat')
const fixed=process.argv.includes('--fixed')
const densities=repeat?[1.25]:[1,1.25,2]
for(const side of ['a','b']){
 const browser=await launch()
 try{
  for(const dpr of densities){
   const tab=await openTab(browser,{phone:{...PHONE,dpr},inject:['window.realFrame=window.requestAnimationFrame.bind(window)',clockSource()+(fixed?';__clock.freeze()':''),'('+install+')()']})
   const {evaluate,waitFor,touch,on}=tab
   const errors=[]
   on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.exception?.description??e.exceptionDetails.text))
   on('Runtime.consoleAPICalled',e=>{if(['error','warning'].includes(e.type))errors.push(e.args.map(a=>a.value??a.description))})
   await tab.goto('http://127.0.0.1:'+(side==='a'?5221:5222))
   if(fixed){
     await waitFor('window.track && window.gl',15000)
     // Make the same floating-point clock values reach both spring solvers.
     await evaluate('if(!gl.finish)throw Error("Missing WebGL2");gl.finish()')
     await sleep(300)
     await evaluate('__clock.frame(90,1000/60)')
   }
   await waitFor("window.track && window.gl && track().querySelector('canvas')?.width>0 && track().querySelector('canvas').style.visibility!=='hidden'",15000)
   await sleep(250)
   await evaluate('__clock.freeze()')
   const rows=data[side+dpr]=[]
   const step=async(n=1)=>{
     if(process.argv.includes('--paced')){
       await evaluate('(async()=>{for(let i=0;i<'+n+';i++){await new Promise(realFrame);await __clock.frame(1,1000/60)}})()')
     }else await evaluate('__clock.frame('+n+',1000/60)')
   }
   const snap=async label=>{
     const sample=await evaluate('snapshot('+(/ held$| release 1$/.test(label))+')')
     if(sample.raw){
       const bytes=Buffer.from(sample.raw,'base64')
       images.set(side+dpr+label,bytes)
       writeFileSync(join(process.argv[2],side+'-'+dpr+'-'+label.replaceAll(' ','-')+'.rgba.gz'),gzipSync(bytes))
       delete sample.raw
     }
     assert.equal(sample.form,String(sample.value))
     rows.push({label,...sample})
   }
   for(const [i,options] of [
     {size:'md',restFrost:1},
     {size:'sm',restFrost:0,theme:'dark',lensScale:.72,refraction:51,dispersion:.18,color:'#ff8121'},
     {size:'xl',restFrost:.6,theme:'light',lensScale:1,magnification:.12,pressBounce:.55},
   ].entries()){
     await evaluate('Object.assign(state.options,'+JSON.stringify(options)+');state.value=42')
     await step(150)
     await snap(i+' rest')
     const [x,y,w]=await evaluate('(()=>{const r=track().getBoundingClientRect();return [r.left,r.top+r.height/2,r.width]})()')
     await touch('touchStart',x+w*.42,y)
     for(const n of [1,4,10,20,40]){await step(n);await snap(i+' press '+n)}
     for(const f of [.8,.98,.05,.32,.64]){
       await touch('touchMove',x+w*f,y)
       await step(2);await snap(i+' move '+f)
     }
     await step(120)
     await snap(i+' held')
     await touch('touchEnd')
     for(const n of [1,3,8,16,32,100]){await step(n);await snap(i+' release '+n)}
     assert.ok(await evaluate('nativeValue()>50'))
   }
   await evaluate('state.accept=false')
   const before=await evaluate('nativeValue()')
   await evaluate('document.querySelector("[role=slider]").focus()')
   for(const type of ['rawKeyDown','keyUp'])await tab.send('Input.dispatchKeyEvent',{type,key:'Home',code:'Home',windowsVirtualKeyCode:36})
   await step(90)
   assert.equal(await evaluate('state.value'),before)
   assert.equal(await evaluate('nativeValue()'),before)
   await snap('controlled refusal')
   assert.equal(await evaluate('gl.getError()'),0)
   assert.deepEqual(errors,[])
   console.log(side,dpr,rows.length)
   await tab.close()
  }
 }finally{await browser.close()}
}
const diffs=[]
for(const dpr of densities)for(const [i,x] of data['a'+dpr].entries()){
 const y=data['b'+dpr][i]
 assert.equal(x.value,y.value)
 if(x.sha!==y.sha){
   const a=images.get('a'+dpr+x.label),b=images.get('b'+dpr+x.label)
   const px=[]
   if(a&&b)for(let j=0;j<a.length;j+=4){
     const delta=Math.max(...[0,1,2,3].map(k=>Math.abs(a[j+k]-b[j+k])))
     if(delta)px.push([j/4%x.width,Math.floor(j/4/x.width),delta,[...a.slice(j,j+4)],[...b.slice(j,j+4)]])
   }
   diffs.push({dpr,label:x.label,pixels:px.length||undefined,max:px.length?Math.max(...px.map(p=>p[2])):undefined,examples:px.slice(0,4)})
 }
}
writeFileSync(join(process.argv[2],'optics.json'),JSON.stringify({diffs,data},null,2)+'\n')
console.log('differences',diffs)
