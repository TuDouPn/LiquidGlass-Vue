// Run outside timings. Verify independent canvas content before and after
// changing which instance supplies a shared track, including context recovery.
import {build,preview} from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwind from '@tailwindcss/vite'
import {copyFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {launch,openTab,PHONE,sleep} from '../../lib/cdp.mjs'
import {clockSource} from '../../lib/clock.mjs'
import assert from 'node:assert/strict'

const [a,b,output]=process.argv.slice(2)
const touch=process.argv.includes('--touch')
mkdirSync(output,{recursive:true})
const main=`
import {createApp,reactive,h} from 'vue'
import Slider from '../../../src/components/GlassSlider.vue'
import Checkbox from '../../../src/components/GlassCheckbox.vue'
import Switch from '../../../src/components/GlassSwitch.vue'
import './style.css'
const kind=location.search.slice(1)
const type={slider:Slider,checkbox:Checkbox,switch:Switch}[kind]
const rows=window.rows=reactive(Array.from({length:8},(_,i)=>({
 id:i, value:kind==='slider'?42:false, color:i%2?'#277dda':'#ad3932',
 size:'md',theme:'light',disabled:false,on:true
})))
document.querySelector('main').className='many'
createApp({render:()=>rows.filter(row=>row.on).map(row=>h('div',{
 key:row.id,style:{width:'92px'},'data-row':row.id
},[h(type,{modelValue:row.value,label:'',color:row.color,size:row.size,theme:row.theme,disabled:row.disabled,
 ...(kind==='slider'?{restFrost:row.frost??1}:{}),
 'onUpdate:modelValue':next=>{if(window.sync)rows.forEach(r=>r.value=next);else row.value=next}})]))}).mount('main')
window.setValues=(x,y)=>rows.forEach((r,i)=>r.value=kind==='slider'?x:y)
`

function probe(){

  window.delivered=0
  window.addEventListener('pointermove',()=>window.delivered++,{capture:true,passive:true})
 const proto=WebGL2RenderingContext.prototype
 let gl,draws=0,uploads=0,copies=0
 const textures=new Set()
 for(const Canvas of [HTMLCanvasElement,window.OffscreenCanvas]){
  if(!Canvas)continue
  const get=Canvas.prototype.getContext
  Canvas.prototype.getContext=function(kind,...args){
   const ctx=get.call(this,kind,...args)
   if(kind==='webgl2'&&ctx&&!gl){
     gl=window.gl=ctx
     this.addEventListener('webglcontextlost',()=>textures.clear())
     this.addEventListener('webglcontextrestored',()=>window.restored=true)
   }
   return ctx
  }
 }
 const create=proto.createTexture,drop=proto.deleteTexture,draw=proto.drawArrays,upload=proto.texImage2D
 proto.createTexture=function(){const t=create.call(this);if(t)textures.add(t);return t}
 proto.deleteTexture=function(t){textures.delete(t);return drop.call(this,t)}
 proto.drawArrays=function(...args){draws++;return draw.apply(this,args)}
 proto.texImage2D=function(...args){uploads++;return upload.apply(this,args)}
 const copy=CanvasRenderingContext2D.prototype.drawImage
 CanvasRenderingContext2D.prototype.drawImage=function(...args){
   if(this.canvas.isConnected)copies++
   return copy.apply(this,args)
 }
 window.read=async()=>{
   const hash={}
   for(const c of document.querySelectorAll('main canvas')){
     if(c.style.visibility==='hidden'||!c.width)throw Error('Missing canvas')
     const ctx=new OffscreenCanvas(c.width,c.height).getContext('2d')
     ctx.drawImage(c,0,0)
     const bytes=ctx.getImageData(0,0,c.width,c.height).data
     if(!bytes.some((x,i)=>i%4===3&&x>0))throw Error('Empty control')
     const digest=await crypto.subtle.digest('SHA-256',bytes)
     hash[c.closest('[data-row]').dataset.row]=[c.width,c.height,[...new Uint8Array(digest)].map(i=>i.toString(16).padStart(2,'0')).join('')]
   }
   const result={hash,draws,uploads,copies,textures:textures.size,buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],glError:gl.getError(),lost:gl.isContextLost()}
   draws=uploads=copies=0
   return result
 }
}

const data={}
for(const [side,snapshot] of [['a',a],['b',b]]){
 const root=resolve(snapshot,'perf/fixtures/groups')
 mkdirSync(root,{recursive:true})
 for(const f of ['index.html','style.css'])copyFileSync('perf/fixtures/controls/'+f,join(root,f))
 writeFileSync(join(root,'main.js'),main)
 const config={root,configFile:false,publicDir:false,logLevel:'error',build:{outDir:resolve(snapshot,'groups')}}
 await build({...config,plugins:[vue(),tailwind()]})
 const server=await preview({...config,preview:{host:'127.0.0.1',port:0}})
 const browser=await launch()
 try{
  for(const kind of ['slider','switch','checkbox']){
   const tab=await openTab(browser,{phone:{...PHONE,dpr:2},inject:[clockSource(),'('+probe+')()']})
   const {evaluate,waitFor,on}=tab, errors=[]
   on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.exception?.description??e.exceptionDetails.text))
   on('Runtime.consoleAPICalled',e=>{if(e.type==='error'||e.type==='warning')errors.push(e.args.map(a=>a.value??a.description))})
   const result=data[side+'-'+kind]={}
   await tab.goto(server.resolvedUrls.local[0]+'?'+kind)
   await waitFor('window.gl&&document.querySelectorAll("main canvas").length===8 && Array.from(document.querySelectorAll("main canvas")).every(c=>c.width&&c.style.visibility!=="hidden")',20000)
   await sleep(150)
   await evaluate('__clock.freeze()')
   const step=n=>evaluate('__clock.frame('+n+',1000/60)')
   const state=async(label,action='',n=180)=>{
     if(action)await evaluate(action)
     await step(n)
     const r=result[label]=await evaluate('read()')
     assert.ok(!r.glError&&!r.lost,label)
     assert.equal(Object.keys(r.hash).length,await evaluate('rows.filter(r=>r.on).length'))
   }
   await state('initial','',5)
   await state('moving','setValues(80,true)',8)
   await state('shared')
   await state('split',kind==='slider'?'rows[4].value=14;rows[5].value=24':'rows[4].value=rows[5].value=false')
   await state('rejoin','setValues(55,false)')
   await state('independent','rows[6].theme="dark";rows[7].size="sm";rows[5].color="#2db361";rows[3].disabled=true;rows[4].frost=0.25')
   await state('discardOwners','rows[0].on=rows[1].on=false;setValues(71,true)')
   await state('remount','rows[0].on=rows[1].on=true;setValues(35,false)')
   await state('oneStyle','rows.forEach(r=>Object.assign(r,{size:"md",color:"#277dda",theme:"light",disabled:false,frost:1}));setValues(83,true)')
   if(touch){
     const slider=kind==='slider'
     await state('beforeTouch','window.sync=true;setValues(42,false)')
     for(const index of [0,7]){
       await evaluate('window.sync='+String(index===0))
       const sel=slider?'[data-slot=slider-track]':'[role='+kind+']'
       const [x,y,w]=await evaluate('(()=>{const r=document.querySelectorAll("'+sel+'")['+index+'].getBoundingClientRect();return [r.left,r.top+r.height/2,r.width]})()')
       await tab.touch('touchStart',x+w*(slider ? .42 : .5),y)
       await state('press'+index,'',6)
       if(slider){
         for(const v of [.88,.19,index===0 ? .72 : .07]){
           const before=await evaluate('delivered')
           await tab.touch('touchMove',x+w*v,y)
           await waitFor('delivered>'+before,2500)
           await state('move'+index+'-'+v,'',3)
         }
       }
       await tab.touch('touchEnd')
       await state('release'+index,'',9)
       await state('settle'+index)
       const values=await evaluate('rows.map(r=>r.value)')
       if(index===0)assert.ok(new Set(values).size===1&&(slider?values[0]>60:values[0]===true))
       else assert.ok(values[0]!==values[7])
     }
     await state('reset','window.sync=false;setValues(83,true)')
   }
   await evaluate('document.querySelector("main").style.transform="translateY(-2500px)"')
   await sleep(180)
   await step(2)
   await evaluate('__clock.frame(1,2500)')
   await sleep(100)
   await state('offscreen','',1)
   await evaluate('document.querySelector("main").style.transform=""')
   await sleep(180)
   await state('return')
   await evaluate('window.ext=gl.getExtension("WEBGL_lose_context");ext.loseContext()')
   await waitFor('gl.isContextLost()')
   await sleep(120)
   await evaluate('ext.restoreContext()')
   await waitFor('window.restored',5000)
   await sleep(300)
   await state('restored')
   await state('afterRestore',kind==='slider'?'rows[7].value=7':'rows[7].value=false')
   await state('unmounted','rows.forEach(r=>r.on=false)',2)
   assert.deepEqual(errors,[])
   console.log(side,kind,'draws',result.initial.draws,'textures',result.initial.textures,result.offscreen.textures,result.unmounted.textures)
   await tab.close()
   writeFileSync(join(output,'groups.json'),JSON.stringify(data,null,2)+'\n')
  }
 }finally{await browser.close();await server.close()}
}
const diffs=[]
for(const kind of ['slider','switch','checkbox']){
 const left=data['a-'+kind],right=data['b-'+kind]
 for(const [key,row] of Object.entries(left)){
   assert.deepEqual(right[key].buffer,row.buffer,kind+' '+key)
   for(const [i,value] of Object.entries(row.hash))if(JSON.stringify(value)!==JSON.stringify(right[key].hash[i]))diffs.push([kind,key,i])
 }
 assert.equal(right.initial.draws,2)
 assert.equal(right.unmounted.textures,1)
 assert.equal(right.offscreen.textures,1)
}
writeFileSync(join(output,'differences.json'),JSON.stringify(diffs,null,2)+'\n')
console.log('mismatched canvas hashes',diffs)
