// The thumb can still be at the right edge immediately after an external
// value change. Check the existing hit target against the baseline.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {launch,openTab,PHONE,sleep} from '../../lib/cdp.mjs'
import {clockSource} from '../../lib/clock.mjs'
const results=[]
for(const port of [5221,5222]){
 const browser=await launch()
 try{
  const t=await openTab(browser,{phone:{...PHONE,dpr:2},inject:[clockSource()]})
  const {evaluate,waitFor,touch}=t
  await t.goto('http://127.0.0.1:'+port)
  await waitFor('window.track&&track().querySelector("canvas").width>0')
  await sleep(250)
  await evaluate('state.options.size="lg";document.querySelector("form").style.width="210px";state.value=100')
  await sleep(150)
  await evaluate('__clock.freeze();__clock.frame(160,1000/60)')
  await evaluate('state.value=25')
  await evaluate('__clock.frame(1,1000/60)')
  const [x,y]=await evaluate('(()=>{const r=track().getBoundingClientRect();return [r.x+r.width*.78,r.y+r.height/2]})()')
  const tap=async()=>{
    await touch('touchStart',x,y)
    await evaluate('__clock.frame(3,1000/60)')
    await touch('touchEnd')
    return evaluate('state.value')
  }
  const moving=await tap()
  await evaluate('__clock.frame(160,1000/60)')
  const settled=await tap()
  results.push({moving,settled})
 }finally{await browser.close()}
}
writeFileSync(new URL('rapid.json',import.meta.url),JSON.stringify(results,null,2)+'\n')
console.log(results)
assert.deepEqual(results[1],results[0])
assert.ok(results[1].settled>70)
