// Diagnostic only. Trace loading with the same 30-slider production fixture.
import {launch,openTab,PHONE,trace,sleep} from '../../lib/cdp.mjs'
import {writeFileSync} from 'node:fs'
const browser=await launch()
try{
 const tab=await openTab(browser,{phone:{...PHONE,dpr:2,cpu:6}})
 await tab.throttle(6)
 const {events}=await trace(tab,async()=>{
   await tab.goto('http://127.0.0.1:'+process.argv[2]+'/components/slider?count=30&sync')
   await tab.waitFor('document.querySelectorAll("main canvas").length===30&&Array.from(document.querySelectorAll("main canvas")).every(c=>c.width&&c.style.visibility!=="hidden")',18000)
   await sleep(250)
 })
 const tasks=events.filter(e=>e.dur>50000&&e.name==='RunTask').sort((a,b)=>b.dur-a.dur)
 const first=tasks.find(t=>events.some(e=>e.pid===t.pid&&e.tid===t.tid&&e.name==='EvaluateScript'&&e.ts>=t.ts&&e.ts<t.ts+t.dur))??tasks[0]
 const rows=events.filter(e=>e.dur&&e.pid===first.pid&&e.tid===first.tid&&e.ts>=first.ts&&e.ts<first.ts+first.dur)
 const byName={}
 for(const e of rows){
   const entry=byName[e.name]??={count:0,total:0,max:0}
   entry.count++;entry.total+=e.dur/1000;entry.max=Math.max(entry.max,e.dur/1000)
 }
 const top=Object.entries(byName).sort((a,b)=>b[1].total-a[1].total).slice(0,65)
 const timeline=rows.filter(e=>e.dur>=3000&&['FunctionCall','EvaluateScript','UpdateLayoutTree','Layout','RunMicrotasks','ParseHTML','FireAnimationFrame','v8.compile'].includes(e.name)).map(e=>({t:(e.ts-first.ts)/1000,name:e.name,ms:e.dur/1000,fn:e.args?.data?.functionName}))
 const result={top,timeline}
 writeFileSync(process.argv[3],JSON.stringify(result,null,2)+'\n')
 console.log('Task',first.dur/1000,'Layout',byName.Layout,'Style',byName.UpdateLayoutTree,'script',byName.EvaluateScript)
}finally{await browser.close()}
