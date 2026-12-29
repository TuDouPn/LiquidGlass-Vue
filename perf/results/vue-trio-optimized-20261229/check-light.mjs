import {launch,openTab,PHONE,sleep} from '../../lib/cdp.mjs'
import {pageOf,perform} from '../../kit/pages.mjs'
import {PROBE} from '../../kit/measure.mjs'
import {spawn} from 'node:child_process'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const base='http://127.0.0.1:5256'
const server=spawn(process.execPath,['perf/lib/serve.mjs','perf/out/trio-1229/cross/dist-b','5256'])
const report=[]
function monitor(mask,scroll){
  if(scroll)document.addEventListener('DOMContentLoaded',()=>{document.documentElement.dataset.glassScroll=scroll})
  const proto=WebGL2RenderingContext.prototype
  const {shaderSource,getExtension}=proto
  const sources=window.fragments=[]
  proto.shaderSource=function(shader,s){
    if(s.includes('void main')&&!s.includes('gl_Position'))sources.push(s.length)
    return shaderSource.call(this,shader,s)
  }
  if(mask)proto.getExtension=function(n){return n==='KHR_parallel_shader_compile'?null:getExtension.call(this,n)}
}
try{
 await sleep(450)
 assert.equal(server.exitCode,null)
 const browser=await launch()
 try{
  for(const [slug,mask,policy] of [['cards',true],['cards',false,'defer'],['cards',true,'live'],['select40',true],['bar',true],['tabs',true],['button',true],['slider',true],['checkbox',true],['switch',true]]){
   const errors=[]
   const tab=await openTab(browser,{phone:{...PHONE,dpr:2},inject:[PROBE,'('+monitor+')('+mask+','+JSON.stringify(policy)+')']})
   try {
    tab.on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.exception?.description??e.exceptionDetails.text))
    tab.on('Runtime.consoleAPICalled',e=>{if(['warning','error'].includes(e.type))errors.push(e.args[0].value)})
    await tab.throttle(6)
    await tab.goto(base+'/components/'+slug)
    await tab.waitFor('__kit.first.glass>0',8000)
    await sleep(1000)
    const row={slug,mask,policy}
    if(slug==='cards'){
      await tab.evaluate('__kit.open("scroll")')
      await tab.evaluate(`new Promise(resolve=>{
        const start=performance.now()
        function scroll(t){
          const f=Math.max(0,Math.min(1,(t-start)/1000))
          scrollTo(0,Math.round(1200*f))
          if (f<1) requestAnimationFrame(scroll)
          else resolve(true)
        }
        requestAnimationFrame(scroll)
      })`)
      row.during=await tab.evaluate("__kit.win.n['gl.drawArrays']||0")
      await tab.evaluate('__kit.open("resume")')
      await sleep(1250)
      row.after=await tab.evaluate("__kit.win.n['gl.drawArrays']||0")
      row.visible=await tab.evaluate(`[...document.querySelectorAll('main>div')].filter(el=>{const r=el.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight}).map(el=>el.hasAttribute('data-glass-ready'))`)
      assert.ok(row.visible.length>=6&&row.visible.every(Boolean))
      if(policy==='live')assert.ok(row.during>0)
      else assert.ok(row.during===0&&row.after>0,JSON.stringify(row))
    }else{
      const page=slug==='bar'?{slug,steps:[['drag',{sel:'main',page:true},[.17,.5],[.83,-1.1],18,20]]}:pageOf(slug==='select40'?'select':slug)
      await perform(tab,page)
      await sleep(1200)
      row.value=await tab.evaluate('record.at(-1)')
      assert.equal(row.value,{slider:83,button:'clicked',tabs:'Day',bar:'Month',select40:'2',checkbox:true,switch:true}[slug])
    }
    row.shaders=await tab.evaluate('fragments')
    if(mask)assert.ok(row.shaders.length && Math.max(...row.shaders)<20000)
    row.painted=await tab.evaluate(`[...document.querySelectorAll('main canvas')].some(c=>c.height&&c.width&&c.getContext('2d')?.getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>0))`)
    assert.ok(row.painted)
    assert.deepEqual(await tab.evaluate('__kit.glErrors()'),[])
    assert.deepEqual(errors,[])
    console.log(JSON.stringify(row))
    report.push(row)
   } catch(e){ console.error(slug,errors);throw e } finally{await tab.close()}
  }
 }finally{await browser.close()}
}finally{server.kill()}
writeFileSync(new URL('./light.json',import.meta.url),JSON.stringify(report,null,2)+'\n')
