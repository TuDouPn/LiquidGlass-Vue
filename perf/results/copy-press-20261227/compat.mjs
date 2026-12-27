// Check distinct feature and failure paths, including a failed bitmap handoff.
import {launch,openTab,PHONE,sleep} from '../../lib/cdp.mjs'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
function install(mode){
 if(mode==='absent')window.OffscreenCanvas=undefined
 const stats=window.stats={calls:[],transfers:0,closed:0}
 if(window.OffscreenCanvas){
   const transfer=OffscreenCanvas.prototype.transferToImageBitmap,close=ImageBitmap.prototype.close
   OffscreenCanvas.prototype.transferToImageBitmap=mode==='noBitmap'?undefined:function(){
     stats.transfers++
     if(mode==='transferFailure')throw new DOMException('Simulated failure','InvalidStateError')
     return transfer.call(this)
   }
   ImageBitmap.prototype.close=function(){stats.closed++;return close.call(this)}
 }
 for(const Canvas of [window.OffscreenCanvas,HTMLCanvasElement]){
   if(!Canvas)continue
   const get=Canvas.prototype.getContext
   Canvas.prototype.getContext=function(type,...args){
     if(type!=='webgl2')return get.call(this,type,...args)
     const html=Canvas===HTMLCanvasElement
     stats.calls.push(html?'html':'offscreen')
     if(mode==='noGL'||(!html&&mode==='null'))return null
     if(!html&&mode==='throws')throw new TypeError('Simulated unsupported context')
     const result=get.call(this,type,...args)
     if(result)window.gl=result
     return result
   }
 }
}
const results=[]
for(const mode of ['normal','reduced','absent','noBitmap','null','throws','transferFailure','noGL']){
 const browser=await launch()
 try{
  const tab=await openTab(browser,{phone:{...PHONE,dpr:2},inject:['('+install+')('+JSON.stringify(mode)+')']})
  const {evaluate,waitFor,on,touch,send}=tab,errors=[]
  if(mode==='reduced')await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
  on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.text))
  on('Runtime.consoleAPICalled',e=>{if(e.type==='error')errors.push(e.args.map(a=>a.value??a.description))})
  await tab.goto('http://127.0.0.1:5222/components/slider')
  await waitFor('stats.calls.length>0 && document.querySelector("main canvas")',10000)
  await evaluate(`
    window.canvas=document.querySelector('main canvas')
    window.track=canvas.parentElement
    window.value=()=>Number(document.querySelector('main input[type=range]').value)
    window.xy=f=>{const r=track.getBoundingClientRect();return [r.left+r.width*f,r.top+r.height/2]}
    window.sample=()=>{
      const c=document.createElement('canvas')
      c.width=canvas.width;c.height=canvas.height
      const ctx=c.getContext('2d')
      ctx.drawImage(canvas,0,0)
      const bytes=ctx.getImageData(0,0,c.width,c.height).data
      if(!bytes.some((v,i)=>i%4===3&&v>0))throw Error('Empty control')
      return c.toDataURL().length
    }
  `)
  if(mode==='noGL')await waitFor('track.querySelector("span[aria-hidden=true]")')
  else await waitFor('window.gl&&canvas.width&&canvas.style.visibility!=="hidden"&&!track.querySelector("span[aria-hidden=true]")',15000)
  await sleep(180)
  assert.equal(await evaluate('value()'),42)
  if(mode!=='noGL')await evaluate('sample()')
  await touch('touchStart',...await evaluate('xy(.42)'))
  await send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})
  await sleep(180)
  assert.equal(await evaluate('value()'),42)
  await touch('touchStart',...await evaluate('xy(.1)'))
  await waitFor('value()===10',2500)
  await send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})
  await waitFor('value()===42',2500)
  await sleep(1100)
  await touch('touchStart',...await evaluate('xy(.42)'))
  await touch('touchMove',...await evaluate('xy(.85)'))
  await touch('touchEnd')
  await waitFor('value()===85',4000)
  await sleep(200)
  const data=await evaluate('({...stats,values:changes,error:window.gl?.getError(),pixels:window.gl?sample():null})')
  if(mode!=='noGL')assert.equal(data.error,0)
  if(['normal','reduced'].includes(mode))assert.ok(data.transfers>0&&data.closed===data.transfers)
  else if(mode==='transferFailure')assert.ok(data.transfers===1&&!data.closed)
  else assert.equal(data.transfers,0)
  assert.deepEqual(errors,[])
  results.push({mode,...data})
  console.log(mode,'OK',data.calls,data.transfers,data.closed)
 }finally{await browser.close()}
}
writeFileSync(new URL('compat.json',import.meta.url),JSON.stringify(results,null,2)+'\n')
