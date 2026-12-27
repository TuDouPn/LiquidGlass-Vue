import {launch,openTab,PHONE,sleep} from '../../lib/cdp.mjs'
import {pageOf,perform,centre} from '../../kit/pages.mjs'
import {endStateExpression} from '../../kit/outcomes.mjs'
import assert from 'node:assert/strict'
const browser=await launch()
try {
 for(const slug of ['slider','switch','checkbox']){
   const page=pageOf(slug)
   const t=await openTab(browser,{phone:{...PHONE,dpr:2},inject:slug==='switch'?["localStorage.setItem('liquidglass-vue-theme','dark')"]:[]})
   const errors=[]
   t.on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.text))
   t.on('Runtime.consoleAPICalled',e=>{if(e.type==='error')errors.push(e.args.map(a=>a.value))})
   await t.send('Network.setBlockedURLs',{urls:['*api.github.com*','*v.akalan.dev*']})
   await t.goto((process.argv[2]??'http://127.0.0.1:5173')+page.path)
   await t.waitFor("document.querySelector('.docs-primary .demo-stage canvas')",18000)
   await centre(t)
   await t.waitFor("document.querySelector('.docs-primary .demo-stage canvas').width>0",18000)
   await sleep(450)
   await perform(t,page)
   await sleep(400)
   const outcome=await t.evaluate(endStateExpression(page))
   console.log(slug,outcome.ok,outcome.state,errors)
   assert.ok(outcome.ok)
   if(slug==='slider'){
     assert.equal(outcome.state.value,'83')
     await perform(t,{steps:[['focus',{sel:'[role=slider]'}],['key','End']]})
     await t.waitFor("document.querySelector('.docs-primary .demo-stage [role=slider]').value==='100'")
   }
   assert.deepEqual(errors,[])
   await t.close()
 }
}finally{await browser.close()}
