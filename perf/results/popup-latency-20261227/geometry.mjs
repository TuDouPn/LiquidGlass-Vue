// Remove only the test page's fixed-height rules. Check the actual menu
// scroll range, the GPU target and the last row at the bottom of the list.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {launch,openTab,PHONE,sleep} from '../../lib/cdp.mjs'
const results={}
for(const side of ['a','b']){
 const browser=await launch()
 try{
  const tab=await openTab(browser,{phone:{...PHONE,dpr:2}})
  const {evaluate,waitFor}=tab
  await tab.goto('http://127.0.0.1:'+(side==='a'?5221:5222)+'/components/menu80')
  await waitFor('document.querySelector("main button[data-glass-ready]")')
  const removed=await evaluate(`(()=>{
    let n=0
    for(const sheet of document.styleSheets){
      if(!sheet.href)continue
      for(let i=sheet.cssRules.length-1;i>=0;i--){
        const selector=sheet.cssRules[i].selectorText?.replace(/\\s+/g,'')
        if(selector==='[data-glass-popup]>[data-glass-list]'||selector==='[data-glass-list][role="menuitem"]'||selector==='[data-glass-list][role=menuitem]'){
          sheet.deleteRule(i);n++
        }
      }
    }
    return n
  })()`)
  assert.equal(removed,2)
  await evaluate('document.querySelector("main button").click()')
  await waitFor('document.querySelectorAll("[role=menuitem]").length===80 && document.querySelector("[data-glass-popup] canvas").width>0',15000)
  await sleep(1300)
  const stats=await evaluate(`(()=>{
    const panel=document.querySelector('[data-glass-popup]'), list=panel.querySelector('[data-glass-list]'), c=panel.querySelector('canvas')
    const box=panel.getBoundingClientRect()
    const row=list.querySelectorAll('[role=menuitem]')[79]
    list.scrollTop=list.scrollHeight
    const last=row.getBoundingClientRect()
    return {height:box.height,top:box.top,bottom:box.bottom,canvas:[c.width,c.height],targetPixels:c.width*c.height,scroll:list.scrollTop,
      lastVisible:last.bottom<=innerHeight&&last.top>=0,itemHeight:last.height,screen:innerHeight,room:getComputedStyle(panel).getPropertyValue('--available-height')}
  })()`)
  results[side]=stats
  console.log(side,stats)
  if(side==='b')assert.ok(stats.top>=-1&&stats.bottom<=stats.screen+1&&stats.scroll>0&&stats.lastVisible&&stats.itemHeight>39)
 }finally{await browser.close()}
}
writeFileSync(new URL('geometry.json',import.meta.url),JSON.stringify(results,null,2)+'\n')
