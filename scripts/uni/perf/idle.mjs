import { appendFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { withBench } from './webview.mjs'

// Let entrance animations settle. Deliberately avoid rAF polling here.
const [port, output] = process.argv.slice(2)
if (!port || !output) throw Error('Expected forwarded port and JSONL output path')
await withBench(port,async ({run}, revision)=>{
  for (const name of ['Switch','Grid','Linked','Roam','Plan']) {
    if (await run('document.hidden')) throw Error('WebView backgrounded')
    await run('GlassRoam.show('+JSON.stringify(name==='Plan'?'Roam':name)+')')
    if (name==='Plan') {
      await delay(850)
      await run("document.querySelectorAll('header [role=radio]')[2].click()")
    }
    await delay(2500)
    const result = await run(`(async () => {
      const gl = WebGL2RenderingContext.prototype
      const calls = ['drawArrays','drawArraysInstanced','drawElements','drawElementsInstanced','texImage2D','texSubImage2D']
      const original = calls.map(key=>gl[key])
      let draws = 0, uploads = 0, touched = false
      const touch = () => {touched=true}
      addEventListener('pointerdown',touch,true)
      const start = performance.now()
      try {
        calls.forEach((key,i)=>{
          gl[key] = function(...args){
            if(i<4)draws++
            else uploads++
            return original[i].apply(this,args)
          }
        })
        await new Promise(resolve=>setTimeout(resolve,1500))
        return {ms:Math.round(performance.now()-start),draws,uploads,ok:!touched && !document.hidden}
      } finally {
        calls.forEach((key,i)=>{gl[key]=original[i]})
        removeEventListener('pointerdown',touch,true)
      }
    })()`)
    console.log(name,result)
    appendFileSync(output,JSON.stringify({name,revision,...result})+'\n')
  }
})
