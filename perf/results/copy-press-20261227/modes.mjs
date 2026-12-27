import {launch,openTab,PHONE} from '../../lib/cdp.mjs'
import {writeFileSync} from 'node:fs'

function run(mode){
 const source=mode.includes('off')?new OffscreenCanvas(240,224):document.createElement('canvas')
 source.width=240;source.height=224
 const gl=source.getContext('webgl2',{alpha:true,antialias:false,depth:false,desynchronized:mode.includes('fast'),preserveDrawingBuffer:mode.includes('keep')})
 const targets=Array.from({length:8},()=>{
   const c=document.body.appendChild(document.createElement('canvas'))
   c.width=240;c.height=224
   return c.getContext('2d',{desynchronized:mode.includes('front'),willReadFrequently:mode.includes('cpu')})
 })
 const frame=()=>new Promise(requestAnimationFrame)
 return (async()=>{
   const samples=[]
   let bad=0,time=0,transfer=0
   for(let i=0;i<22;i++){
     await frame()
     const t=performance.now()
     for(let j=0;j<8;j++){
       gl.clearColor((i+j)%2,0,1-(i+j)%2,1)
       gl.clear(gl.COLOR_BUFFER_BIT)
       const ctx=targets[j]
       const begin=performance.now()
       const img=mode.includes('bitmap')?source.transferToImageBitmap():source
       transfer+=performance.now()-begin
       ctx.clearRect(0,0,240,224)
       ctx.drawImage(img,18,24,136,116,18,24,136,116)
       if(img!==source)img.close()
       time+=performance.now()-begin
     }
     samples.push(performance.now()-t)
     if(i===0||i===21){
       const copy=new OffscreenCanvas(240,224).getContext('2d',{willReadFrequently:true})
       for(let j=0;j<8;j++){
         copy.drawImage(targets[j].canvas,0,0)
         const x=copy.getImageData(50,50,1,1).data
         if(x[0]!==((i+j)%2)*255||x[2]!==((1-(i+j)%2)*255))bad++
       }
     }
   }
   const report={mode,bad,time,transfer,median:samples.sort((a,b)=>a-b)[11],fast:gl.getContextAttributes().desynchronized,front:targets[0].getContextAttributes().desynchronized,error:gl.getError()}
   for(const c of targets)c.canvas.remove()
   gl.getExtension('WEBGL_lose_context')?.loseContext()
   return report
 })()
}
const browser=await launch()
try{
 const t=await openTab(browser,{phone:{...PHONE,dpr:2,cpu:6}})
 await t.goto('data:text/html,<body></body>')
 await t.throttle(6)
 const data=[]
 for(const mode of ['normal','fast','keep','fast-keep','front','fast-front','off','off-fast','off-bitmap','off-bitmap-fast','fast-cpu']){
  try{
   const result=await t.evaluate('('+run+')('+JSON.stringify(mode)+')')
   data.push(result)
   console.log(mode,result.bad,Math.round(result.time),result.median.toFixed(2),result.fast,result.front)
  }catch(e){console.log(mode,e.message)}
 }
 writeFileSync(new URL('modes.json',import.meta.url),JSON.stringify(data,null,2)+'\n')
}finally{await browser.close()}
