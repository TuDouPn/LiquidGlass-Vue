// Outside the timing windows, give both versions the same long translations.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { launch, openTab, PHONE, sleep } from '../../lib/cdp.mjs'
const browser = await launch()
const results = []
try {
  for (const port of [5221,5222]) {
    const tab = await openTab(browser,{phone:{...PHONE,width:320,dpr:2}})
    await tab.send('Network.setBlockedURLs',{urls:['*v.akalan.dev*','*api.github.com*']})
    await tab.goto('http://127.0.0.1:'+port+'/components/dialog#examples')
    await tab.waitFor('document.querySelector("#examples .demo-content button")')
    await tab.evaluate('document.querySelector("#examples .demo-content button").click()')
    await tab.waitFor('document.querySelector("[role=dialog] input")')
    await sleep(900)
    const layout = await tab.evaluate(`(() => {
      const panel=document.querySelector('[role=dialog]')
      const buttons=[...panel.querySelectorAll('button[data-glass-pick]')]
      const read=()=>buttons.map(el=>{
        const {x,y,width,height}=el.getBoundingClientRect()
        return { x,y,width,height,overflow:el.scrollWidth-el.clientWidth }
      })
      const short=read()
      buttons[1].textContent='Save and share release notes'
      return {short,long:read()}
    })()`)
    assert.equal(layout.short.length,2)
    assert.equal(layout.short[0].y, layout.short[1].y)
    if (port===5222) {
      assert.ok(layout.long[1].y < layout.long[0].y)
      assert.ok(layout.long.every(b=>b.overflow<=1 && b.x>=0 && b.x+b.width<=320))
    }
    results.push({port,...layout})
    await tab.close()
  }
} finally { await browser.close() }
console.log(JSON.stringify(results))
writeFileSync(new URL('geometry.json',import.meta.url),JSON.stringify(results,null,2)+'\n')
