import {launch,openTab,PHONE,sleep,trace} from '../../lib/cdp.mjs'
import {pageOf,centre,perform} from '../../kit/pages.mjs'
import {writeFileSync} from 'node:fs'
const browser=await launch()
try{
 const tab=await openTab(browser,{phone:{...PHONE,dpr:2,cpu:6}})
 await tab.throttle(6)
 const page=pageOf('slider')
 await tab.send('Network.setBlockedURLs',{urls:['*v.akalan.dev*','*api.github.com*']})
 await tab.goto('http://127.0.0.1:5221'+page.path)
 await sleep(3000);await centre(tab);await sleep(2000)
 await tab.waitFor("document.querySelector('.docs-primary .demo-stage [data-slot=slider-track] canvas')?.width>0")
 const {events}=await trace(tab,async()=>{await perform(tab,page);await sleep(450)})
 const stats={},dispatch=[]
 for(const e of events){
   if(e.ph!=='X'||!e.dur)continue
   const name=e.name==='EventDispatch'?e.args.data.type:e.name
   const t=stats[name]??={n:0,ms:0,max:0}
   t.n++;t.ms+=e.dur/1000;t.max=Math.max(t.max,e.dur/1000)
   if(name==='pointermove')dispatch.push([e.ts,e.dur])
 }
 const top=Object.entries(stats).sort((a,b)=>b[1].ms-a[1].ms).slice(0,40)
 const timeline=events.filter(e=>dispatch[8]&&e.ts>=dispatch[8][0]&&e.ts<dispatch[9][0]&&e.dur>100).map(e=>[(e.ts-dispatch[8][0])/1e3,e.dur/1000,e.name,e.args?.data?.type??e.args?.data?.functionName])
 writeFileSync(process.argv[2],JSON.stringify({top,timeline},null,2))
 console.log(top.slice(0,12))
}finally{await browser.close()}
