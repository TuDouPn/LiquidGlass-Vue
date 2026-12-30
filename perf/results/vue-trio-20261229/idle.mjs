// Distinguish settling from persistent idle work without starting a polling RAF.
import { launch, openTab, PHONE, sleep } from '../../lib/cdp.mjs'
import { PROBE } from '../../kit/measure.mjs'
import { writeFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
const result = {}
for (const side of ['a','b','c']) {
  const server = spawn(process.execPath,['perf/lib/serve.mjs','perf/out/trio-1229/cross/dist-'+side,'5263'])
  try {
    await sleep(450)
    assert.equal(server.exitCode,null)
    const browser = await launch()
    try {
      const tab = await openTab(browser,{phone:{...PHONE,dpr:2},inject:[PROBE]})
      await tab.throttle(6)
      await tab.goto('http://127.0.0.1:5263/components/bar')
      await tab.waitFor('document.fonts.status==="loaded" && document.querySelector("main").children.length>0')
      await tab.evaluate("document.querySelector('main nav')?.style.setProperty('--bar-height','62px')")
      await tab.waitFor('__kit.first.glass > 0')
      await tab.evaluate('__kit.open("one")')
      for (const [ms,key] of [[1000,'two'],[1000,'three'],[3000,'four'],[5000,'rest']]) {
        await sleep(ms)
        await tab.evaluate('__kit.open("'+key+'")')
      }
      assert.deepEqual(await tab.evaluate('__kit.glErrors()'),[])
      result[side] = await tab.evaluate(`__kit.dump().wins.slice(1,-1).map(w=>({duration:w.t1-w.t0, draws:w.n['gl.drawArrays']??0, raf:w.n['wake.raf']??0}))`)
      console.log(side,result[side])
    } finally {await browser.close()}
  } finally {server.kill()}
}
writeFileSync(new URL('./idle.json',import.meta.url),JSON.stringify(result,null,2)+'\n')
