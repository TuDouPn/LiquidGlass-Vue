// Additional diagnostics on completed builds, run separately from the timed comparisons.
import {launch,openTab,PHONE,sleep} from '../../lib/cdp.mjs'
import {pageOf,centre,perform} from '../../kit/pages.mjs'
import {PROBE} from '../../kit/measure.mjs'
import {spawn} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const root='perf/out/trio-1229/cross'
const result=path=>new URL(path,import.meta.url)
const old=readFileSync(result('../vue-407-20261228/memory.mjs'),'utf8')
const instrument=old.slice(old.indexOf('function instrument'),old.indexOf('const extended'))
// Only mask the parallel-compile extension, using the same condition as Negar's weak-devices.spec.ts.
function withoutParallel(){
 const p=WebGL2RenderingContext.prototype
 const {getExtension,shaderSource}=p
 window.sources=[]
 p.getExtension=function(name){return name==='KHR_parallel_shader_compile'?null:getExtension.call(this,name)}
 p.shaderSource=function(shader,text){
   if(text.includes('void main')&&!text.includes('gl_Position'))sources.push({size:text.length,full:text.includes('uFrostPic'),simple:text.includes('uFaceBend')&&!text.includes('uFrostPic')})
   return shaderSource.call(this,shader,text)
 }
}
const resume=process.argv.includes('--resume')
const load=file=>resume?JSON.parse(readFileSync(result(file),'utf8')):{}
const memory=load('memory.json'),fallback=load('fallback.json')
for(const side of process.env.SIDE||'abc'){
 const server=spawn(process.execPath,['perf/lib/serve.mjs',root+'/dist-'+side,'5257'],{stdio:'inherit'})
 try{
  await sleep(500)
  assert.equal(server.exitCode,null)
  const browser=await launch({flags:['--disable-extensions']})
  try{
   for(const weak of [true,false]) for(const slug of weak?['button','slider','switch','checkbox','tabs']:['button','sliders','many','checks','cards','badge','select40']){
    if((weak?fallback:memory)[slug+'-'+side])continue
    const tab=await openTab(browser,{phone:{...PHONE,dpr:2},inject:weak?[PROBE,'('+withoutParallel+')()']:['('+instrument+')()']})
    const errors=[]
    tab.on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.text))
    tab.on('Runtime.consoleAPICalled',e=>{if(e.type==='error')errors.push(e.args[0].value)})
    try{
     await tab.throttle(6)
     await tab.goto('http://127.0.0.1:5257/components/'+slug)
     await tab.waitFor('!!window.record && !!document.querySelector("main canvas")',12000).catch(async error=>{
      console.error(slug,side,errors,await tab.evaluate('document.body.innerText.slice(0,150)'))
      throw error
     })
     if(weak){
      await centre(tab)
      await sleep(1250)
      await perform(tab,pageOf(slug))
      await sleep(900)
      const data=fallback[slug+'-'+side]=await tab.evaluate(`({sources,record,draws:__kit.win.n['gl.drawArrays']??0,glErrors:__kit.glErrors(),coarse:matchMedia('(pointer: coarse)').matches,visible:[...document.querySelectorAll('main canvas')].filter(c=>c.getClientRects().length&&getComputedStyle(c).visibility==='visible'&&c.width>1).length})`)
      assert.ok(data.coarse && !data.glErrors.length)
      assert.equal(data.record.at(-1),{slider:83,button:'clicked',switch:true,checkbox:true,tabs:'Day'}[slug])
      if(['switch','checkbox'].includes(slug))assert.equal(data.record.join(),'false,true')
      console.log('no parallel',slug,side,data.draws,data.visible)
     }else{
      await tab.waitFor('inspect()?.texels>1 && inspect().visible')
      await sleep(1500)
      const row=memory[slug+'-'+side]={}
      const take=async(key,visible)=>{
       const s=row[key]=await tab.evaluate('inspect()')
       assert.deepEqual([s.width,s.height,s.dpr],[393,780,2])
       assert.ok(s.errors.length && s.errors.every(x=>x===0) && !s.lost && s.visible===visible)
      }
      await take('active',true)
      const open=async()=>{
       await tab.evaluate("document.querySelector('[role=combobox]').click()")
       await tab.waitFor("document.querySelectorAll('[role=option]').length===40")
       await sleep(1600)
      }
      if(slug==='select40'){
       await open()
       await take('open',true)
       await perform(tab,{steps:[['key','Escape']]})
       await tab.waitFor("document.querySelector('[role=combobox]').getAttribute('aria-expanded')!=='true'")
       await sleep(3100)
       await take('closed',true)
      }
      await tab.evaluate("document.body.style.transform='translateY(300vh)'")
      await sleep(500)
      await take('short',false)
      await sleep(2800)
      await take('long',false)
      await tab.evaluate("document.body.style.removeProperty('transform')")
      await tab.waitFor('inspect().texels>1 && inspect().visible')
      await sleep(1500)
      await take('back',true)
      if(slug==='select40'){
       await open()
       await tab.evaluate("document.querySelectorAll('[role=option]')[1].click()")
       await tab.waitFor("window.record.join()==='2' && document.querySelector('[role=combobox]').textContent.includes('City 2')")
       row.selection='City 2'
      }
      console.log('texels',slug,side,row.active.texels,row.long.texels,row.back.texels)
     }
     assert.deepEqual(errors,[])
    }finally{await tab.close()}
    writeFileSync(result(weak?'fallback.json':'memory.json'),JSON.stringify(weak?fallback:memory,null,2)+'\n')
   }
  }finally{await browser.close()}
 }finally{server.kill()}
}
