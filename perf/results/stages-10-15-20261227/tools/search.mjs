// Run via pair.mjs serve. Compare the device screen, layout viewport and visible
// search results at rest, during typing and after choosing the first match.
import assert from 'node:assert/strict'
import {mkdirSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {launch,openTab,PHONE,sleep} from '../../../lib/cdp.mjs'
import {centre, perform, pagesOf} from '../../../kit/pages.mjs'

const [out,...options]=process.argv.slice(2)
assert.ok(out)
mkdirSync(out,{recursive:true})
const browser=await launch()
const results=[]
const [page]=pagesOf('search')
const enforce=!options.includes('--explore')
function geometry(){
  const el=document.documentElement
  const view=el.clientWidth
  const rect=e=>{
    const r=e.getBoundingClientRect(),s=getComputedStyle(e)
    return [e.tagName,String(e.className).slice(0,56),r.left,r.right,r.width,s.overflowX,s.position]
  }
  const stage=document.querySelector('.detail-stage')
  const oversized=[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>view+1)
  const outside=oversized.filter(e=>{
    for(let a=e.parentElement;a;a=a.parentElement)if(getComputedStyle(a).overflowX!=='visible')return false
    return true
  })
  const pick=sel=>[...stage.querySelectorAll(sel)].map(rect).slice(0,6)
  return {screen:[screen.width,screen.height],inner:[innerWidth,innerHeight],client:[view,el.clientHeight],
    scroll:[scrollX,el.scrollWidth,document.body.scrollWidth],scale:visualViewport?.scale,dpr:devicePixelRatio,
    outside:outside.map(rect).slice(0,12),oversized:oversized.length,stage:rect(stage),
    canvas:pick('canvas'),input:pick('[role=combobox]'),options:pick('[role=option]'),
    status:stage.querySelector('p[role=status]')?.textContent}
}
try{
 for(const width of [393,320,360,430])for(const side of ['a','b']){
   const theme=width===320||width===430?'dark':'light'
   const phone={...PHONE,width,height:780,dpr:2,cpu:1}
   const tab=await openTab(browser,{phone,theme,inject:['localStorage.setItem("liquidglass-vue-theme",'+JSON.stringify(theme)+')']})
   const row={width,side,theme,errors:[],states:{}}
   results.push(row)
   const {send,on,evaluate,waitFor}=tab
   const capture=async name=>{
     const state=row.states[name]=await evaluate('('+geometry+')()')
     if(width===393||width===320){
       const shot=await send('Page.captureScreenshot',{format:'png'})
       writeFileSync(join(out,[side,width,name].join('-')+'.png'),Buffer.from(shot.data,'base64'))
     }
     if(enforce&&side==='b'){
       assert.deepEqual(state.inner,[width,780])
       assert.ok(state.scroll[0]===0&&state.scroll[1]===width)
       assert.equal(state.dpr,2)
       assert.ok(state.input[0][2]>=0 && state.input[0][3]<=width)
     }
   }
   try{
     on('Runtime.exceptionThrown',e=>row.errors.push(e.exceptionDetails.text))
     on('Runtime.consoleAPICalled',e=>{if(e.type==='error')row.errors.push(String(e.args[0].value))})
     await tab.goto('http://127.0.0.1:'+(side==='a'?5221:5222)+page.path)
     await waitFor('document.fonts.status==="loaded" && document.querySelector(".detail-stage [role=combobox]")',12000)
     await centre(tab)
     await sleep(1650)
     await capture('rest')
     if(!enforce&&side==='b'){
       await evaluate('document.querySelector("#app").style.overflowX="clip"')
       await sleep(350)
       await capture('clip')
     }
     await perform(tab,page)
     await waitFor('document.querySelector(".detail-stage [role=option]")?.getBoundingClientRect().width>0')
     await sleep(940)
     await capture('type')
     await perform(tab,{...page,steps:[['tap',{sel:'[role=option]'}]]})
     await waitFor('document.querySelector(".detail-stage p[role=status]")?.textContent.includes("Calendar")')
     await sleep(850)
     await capture('chosen')
     assert.deepEqual(row.errors,[])
     row.ok=true
   }catch(e){row.ok=false;row.failure=e.message;process.exitCode=1}
   finally{
     await tab.close()
     writeFileSync(join(out,'checks.json'),JSON.stringify(results,null,2)+'\n')
     console.log(side,width,Object.values(row.states).map(s=>s.inner[0]).join('/'),row.ok?'pass':row.failure)
   }
 }
}finally{await browser.close()}
