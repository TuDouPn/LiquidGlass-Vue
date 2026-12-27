// Exercise browsers that decline, ignore or throw on the optional hint.
// The visible view remains a normal 2D canvas in every case.
import assert from 'node:assert/strict'
import {launch,openTab,PHONE,sleep} from '../../lib/cdp.mjs'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
function install(mode){
 const get=HTMLCanvasElement.prototype.getContext
 const calls=window.calls=[]
 HTMLCanvasElement.prototype.getContext=function(type,options,...args){
   if(type!=='webgl2')return get.call(this,type,options,...args)
   calls.push(!!options?.desynchronized)
   if(mode==='noGL')return null
   if(options?.desynchronized){
     if(mode==='throws')throw new TypeError('Unsupported hint')
     if(mode==='null')return null
     if(mode==='ignored')options={...options,desynchronized:false}
   }
   const result=get.call(this,type,options,...args)
   if(result)window.gl=result
   return result
 }
}
const results=[]
for(const mode of ['normal','ignored','null','throws','noGL','reduced']){
 const browser=await launch()
 try{
  const tab=await openTab(browser,{phone:{...PHONE,dpr:2},inject:['('+install+')('+JSON.stringify(mode)+')']})
  const {evaluate,waitFor,on,touch,send}=tab,errors=[]
  if(mode==='reduced')await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
  on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.text))
  on('Runtime.consoleAPICalled',e=>{if(e.type==='error')errors.push(e.args.map(a=>a.value??a.description))})
  await tab.goto((process.argv[3]??'http://127.0.0.1:5222')+'/components/slider')
  await waitFor('window.calls.length>0&&document.querySelector("main canvas")',10000)
  await evaluate(`
    window.canvas=document.querySelector('main canvas')
    window.track=canvas.parentElement
    window.value=()=>Number(document.querySelector('main input[type=range]').value)
    window.xy=f=>{const r=track.getBoundingClientRect();return [r.left+r.width*f,r.top+r.height*.5]}
  `)
  if(mode==='noGL')await waitFor("track.querySelector('span[aria-hidden=true]')")
  else await waitFor("window.gl && canvas.width && canvas.style.visibility!=='hidden' && !track.querySelector('span[aria-hidden=true]')",15000)
  await sleep(250)
  assert.equal(await evaluate('value()'),42)
  await touch('touchStart',...await evaluate('xy(.42)'))
  await send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})
  await sleep(150)
  assert.equal(await evaluate('value()'),42)
  await touch('touchStart',...await evaluate('xy(.1)'))
  await waitFor('value()===10',2500)
  await send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})
  await waitFor('value()===42',2500)
  await sleep(950)
  await touch('touchStart',...await evaluate('xy(.42)'))
  await touch('touchMove',...await evaluate('xy(.85)'))
  await touch('touchEnd')
  await waitFor('value()===85',4000)
  await sleep(200)
  const data=await evaluate('({calls,values:changes,error:window.gl?.getError(),lowLatency:window.gl?.getContextAttributes().desynchronized,attached:window.gl?.canvas.isConnected})')
  assert.deepEqual(data.calls,['normal','ignored','reduced'].includes(mode)?[true]:[true,false])
  if(mode!=='noGL'){
    assert.equal(data.attached,false)
    assert.equal(data.error,0)
    if(!['normal','reduced'].includes(mode))assert.ok(!data.lowLatency)
  }
  assert.deepEqual(errors,[])
  results.push({mode,...data})
  console.log(mode,'OK')
 }finally{await browser.close()}
}
writeFileSync(join(process.argv[2],'context.json'),JSON.stringify(results,null,2)+'\n')
