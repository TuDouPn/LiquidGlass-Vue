import {launch,openTab,PHONE,DESKTOP,sleep} from '../../lib/cdp.mjs'
const b=await launch()
const geo=()=>['.hero','.hero-layout','.hero-inner','.hero-entrance','.hero-entrance> :first-child','.hero-guide:last-child','.scene-controls','.scenes','#hero-title'].map(sel=>{const x=document.querySelector(sel);if(!x)return [sel]; const r=x.getBoundingClientRect(),s=getComputedStyle(x); return [sel,...[r.x,r.y,r.width,r.height].map(n=>Math.round(n*10)/10),s.marginTop,s.marginBottom]})
try{
 for(const phone of [PHONE,DESKTOP,{...PHONE,width:350,height:680},{...PHONE,width:800,height:520}]) {
  const tab=await openTab(b,{phone})
  const {send,on,waitFor,evaluate}=tab
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
  await send('Network.setBlockedURLs',{urls:['*v.akalan.dev*','*api.github.com*']})
  let pending
  on('Fetch.requestPaused', e=>{pending=e.requestId})
  await send('Fetch.enable',{patterns:[{urlPattern:'*/assets/index-*.js'}]})
  await send('Page.navigate',{url:'http://127.0.0.1:5222/'})
  await waitFor('document.readyState!=="loading" && document.querySelector("#app[data-prerender] h1")')
  const before=await evaluate('('+geo+')()')
  await send('Fetch.continueRequest',{requestId:pending})
  await send('Fetch.disable')
  await waitFor('document.querySelector("#app[data-v-app] .scenes")')
  await sleep(200)
  const after=await evaluate('('+geo+')()')
  console.log(JSON.stringify({before,after}))
  await tab.close()
 }
}finally{await b.close()}
