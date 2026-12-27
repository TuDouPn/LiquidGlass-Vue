import {inspect,inspectPanel} from '../../overall-vue-090-react-404-20261226/cross/fixture/inspect.mjs'
import {launch,openTab,PHONE,sleep} from '../../../lib/cdp.mjs'
import {PROBE} from '../../../kit/measure.mjs'
import {centre,perform} from '../../../kit/pages.mjs'
export {launch}
export async function sample(browser,{url,page,inject,extra}){
 const log=[]
 const tab=await openTab(browser,{phone:{...PHONE,dpr:2,cpu:6},inject:[PROBE,...inject,...(page.inspect?["("+inspect+")()"]:[])]})
 try{
  await tab.send('Log.enable')
  tab.on('Log.entryAdded',e=>{if(/warning|error/.test(e.entry.level))log.push(e.entry.text.slice(0,250))})
  tab.on('Runtime.consoleAPICalled',e=>{if(/warning|error/.test(e.type))log.push(e.args.map(a=>a.value??a.description).join(' ').slice(0,250))})
  tab.on('Runtime.exceptionThrown',e=>log.push(e.exceptionDetails.exception?.description??e.exceptionDetails.text))
  await tab.throttle(6)
  await tab.goto(url+page.path)
  await tab.waitFor('document.fonts.status==="loaded" && document.querySelector("main").children.length>0',12000)
  if(page.slug==='cards')await tab.evaluate("scrollTo(0,0)")
  else await centre(tab)
  if(page.slug==='bar')await tab.evaluate("document.querySelector('main nav')?.style.setProperty('--bar-height','62px')")
  if(!['sweep','gather'].includes(page.slug))await tab.waitFor('__kit.first.glass>0',30000)
  await sleep(700)
  await page.prepare(tab)
  await tab.evaluate('__kit.open("idle")')
  await sleep(650)
  await tab.evaluate('__kit.open("motion",true)')
  await sleep(200)
  if(page.slug==='cards'){
   for(let j=0;j<2;j++){
    await tab.evaluate(`new Promise(done=>{const y=scrollY,t=performance.now();function move(){const f=Math.min(1,(performance.now()-t)/720);scrollTo(0,y+Math.round(600*f));if(f<1)requestAnimationFrame(move);else done(true)}move()})`)
    await sleep(300)
   }
  }else if(page.slug.startsWith('select')){
   await perform(tab,{...page,steps:page.steps.slice(0,2)})
   await tab.waitFor('document.querySelectorAll("[role=option]")[1]?.getBoundingClientRect().height>1',20000)
   await tab.evaluate('window.panel=Array.from(document.querySelectorAll("[role=option]")).filter(e=>e.getClientRects().length).length')
   if(page.inspect){
     const early=await tab.evaluate("("+inspectPanel+")()")
     await tab.waitFor('document.querySelectorAll("[role=option]")[1]?.checkVisibility({opacityProperty:true,visibilityProperty:true})',15000)
     await sleep(1000)
     const settled=await tab.evaluate("("+inspectPanel+")()")
     page.panel={early,settled}
     if(page.waitPanel){
       try{await tab.waitFor('window.popupCopies>0',45000)}catch{page.panel.timeout=true}
       await sleep(500)
       page.panel.later=await tab.evaluate("("+inspectPanel+")()")
     }
    }
   await perform(tab,{...page,steps:page.steps.slice(2)})
  }else await perform(tab,page)
  await sleep(page.after)
  if(page.slug==='sweep')await tab.waitFor('state().overlays===0',15000)
  await tab.evaluate('__kit.close()')
  const errors=await tab.evaluate('__kit.glErrors()')
  const dump=await tab.evaluate('__kit.dump()')
  const more=await tab.evaluate(extra)
  return {page:page.slug,dpr:2,cpu:6,url,dump,errors,log,extra:more,inspection:page.panel}
 }finally{await tab.close()}
}
