// Fixed-step check separate from all timing runs. Compare the first and
// eighth canvases composited over the page's solid background.
import {launch,openTab,PHONE,sleep} from '../../lib/cdp.mjs'
import {clockSource} from '../../lib/clock.mjs'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
const out=process.argv[2], rates=process.argv.slice(3).map(Number)
function probe(){
 const copy=CanvasRenderingContext2D.prototype.drawImage
 const counts=new Map()
 CanvasRenderingContext2D.prototype.drawImage=function(...args){
   const result=copy.apply(this,args)
   if(this.canvas.isConnected)counts.set(this.canvas,(counts.get(this.canvas)??0)+1)
   return result
 }
 window.picture=async(hz,frames)=>{
   const all=[...document.querySelectorAll('main canvas')]
   const controls=[all[0],all.at(-1)]
   const {width:w,height:h}=controls[0]
   const ctx=new OffscreenCanvas(w*2,h).getContext('2d',{willReadFrequently:true})
   const pics=new Uint8Array(w*h*8*frames),draws=[]
   for(let i=0;i<frames;i++){
     counts.clear()
     await __clock.frame(1,1000/hz)
     draws.push(controls.map(c=>counts.get(c)??0))
     ctx.fillStyle='#dedfe2'
     ctx.fillRect(0,0,w*2,h)
     controls.forEach((c,index)=>ctx.drawImage(c,w*index,0))
     pics.set(ctx.getImageData(0,0,w*2,h).data,w*h*8*i)
   }
   const bytes=new Uint8Array(await new Response(new Blob([pics]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer())
   let s=''
   for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384))
   return {w,h,draws,bytes:btoa(s)}
 }
}
const browser=await launch()
try{
 for(const hz of rates)for(const slug of ['switch','checkbox']){
   const rows=[]
   for(const port of [5221,5222]){
     const t=await openTab(browser,{phone:{...PHONE,dpr:2},inject:[clockSource(),'('+probe+')()']})
     const {on,evaluate,waitFor,touch}=t
     const errors=[]
     on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.text))
     on('Runtime.consoleAPICalled',e=>{if(['warning','error'].includes(e.type))errors.push(e.args[0]?.value)})
     await t.goto('http://127.0.0.1:'+port+'/components/'+slug+'?count=8&sync')
     await waitFor('document.querySelectorAll("main canvas").length===8&&Array.from(document.querySelectorAll("main canvas")).every(c=>c.width&&c.style.visibility!=="hidden")',20000)
     await sleep(200)
     await evaluate('__clock.freeze()')
     const xy=await evaluate('(()=>{const b=document.querySelector("[role='+slug+']").getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]})()')
     await touch('touchStart',...xy)
     await evaluate('__clock.frame('+Math.round(.05*hz)+',1000/'+hz+')')
     await touch('touchEnd')
     await waitFor('changes.length===1&&changes[0]')
     const data=await evaluate('picture('+hz+','+Math.ceil(1.6*hz)+')')
     rows.push({...data,bytes:gunzipSync(Buffer.from(data.bytes,'base64'))})
     assert.equal(await evaluate('document.querySelectorAll("[aria-checked=true]").length'),8)
     assert.deepEqual(errors,[])
     await t.close()
   }
   const [a,b]=rows,stride=a.w*a.h*8
   assert.equal(a.bytes.length,b.bytes.length)
   const frames=[]
   for(let i=0;i<a.draws.length;i++){
     let max=0,changed=0
     for(let j=i*stride;j<(i+1)*stride;j+=4){
       const d=Math.max(...[0,1,2].map(k=>Math.abs(a.bytes[j+k]-b.bytes[j+k])))
       if(d)changed++
       if(d>max)max=d
     }
     frames.push({i,base:a.draws[i],candidate:b.draws[i],changed,max})
   }
   const report={hz,slug,total:frames.length,changed:frames.filter(f=>f.changed).length,max:Math.max(...frames.map(f=>f.max)),last:frames.at(-1).changed,
     copies:rows.map(r=>r.draws.flat().reduce((s,v)=>s+v,0))}
   console.log(JSON.stringify(report))
   writeFileSync(join(out,slug+'-'+hz+'.json'),JSON.stringify({...report,frames},null,2)+'\n')
 }
}finally{await browser.close()}
