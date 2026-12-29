// Hold the idle queue at zero, one, or all batches. Open while preparation
// is incomplete and verify that keyboard users can reach the last option.
import {launch,openTab,PHONE,DESKTOP,sleep} from '../../lib/cdp.mjs'
import {perform} from '../../kit/pages.mjs'
import {spawn} from 'node:child_process'
import assert from 'node:assert/strict'
const server=spawn(process.execPath,['perf/lib/serve.mjs','perf/out/trio-1229/cross/dist-b','5258'])
function idle(){
 const queue=new Map()
 let id=0
 window.requestIdleCallback=f=>{queue.set(++id,f);return id}
 window.cancelIdleCallback=i=>queue.delete(i)
 window.stepIdle=()=>{
  const current=[...queue.values()]
  queue.clear()
  for(const f of current)f({didTimeout:false,timeRemaining:()=>20})
  return current.length
 }
 window.pendingIdle=()=>queue.size
}
try{
 await sleep(400)
 assert.equal(server.exitCode,null)
 const browser=await launch()
 try{
  for(const [phone,batches,size] of [[PHONE,1,80],[DESKTOP,1,80],[PHONE,5,80],[DESKTOP,0,120],[PHONE,-1,40]]){
   const tab=await openTab(browser,{phone,inject:[batches===-1?'window.requestIdleCallback=undefined':'('+idle+')()']})
   const errors=[]
   tab.on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.exception?.description??e.exceptionDetails.text))
   tab.on('Runtime.consoleAPICalled',e=>{if(e.type==='error'||e.type==='warning')errors.push(e.args[0].value)})
   try{
    const {waitFor,evaluate}=tab
    const count="document.querySelectorAll('[role=option]').length"
    await tab.goto('http://127.0.0.1:5258/components/select'+size)
    await waitFor("!!document.querySelector('[role=combobox]')")
    await sleep(700)
    if(batches>0){
     await waitFor('pendingIdle()>0')
     for(let i=0;i<batches;i++){
      await evaluate('stepIdle()')
      await waitFor(count+'==='+16*(i+1),2500)
     }
    }else assert.equal(await evaluate(count),0)
    assert.equal(await evaluate("document.querySelector('[role=combobox]').getAttribute('aria-expanded')"),'false')
    if(phone===DESKTOP){
      await perform(tab,{steps:[['focus',{sel:'[role=combobox]'}],['key','ArrowDown']]})
    }else await perform(tab,{steps:[['tap',{sel:'[role=combobox]'}]]})
    await waitFor(count+'==='+size+' && document.querySelector("[role=option]").getClientRects().length>0')
    await sleep(1200)
    if(phone===DESKTOP)await perform(tab,{steps:[['key','End'],['wait',150],['key','Enter']]})
    else await evaluate("Array.from(document.querySelectorAll('[role=option]')).at(-1).click()")
    await waitFor('record.at(-1)==="'+size+'"',3000)
    assert.deepEqual(errors,[])
    console.log(phone===DESKTOP?'keyboard':'touch',size,batches,'batches, last choice OK')
   }finally{await tab.close()}
  }
 }finally{await browser.close()}
}finally{server.kill()}
