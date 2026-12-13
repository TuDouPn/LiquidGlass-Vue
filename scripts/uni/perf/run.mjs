import { instrument, interact } from './probe.mjs'
import { presentation } from './present.mjs'
import { withBench } from './webview.mjs'
// Run only against the --bench renderer in the project's USB-connected debug WebView.
import { setTimeout as delay } from 'node:timers/promises'
import { appendFileSync } from 'node:fs'

import { scenarios } from './scenarios.mjs'

const [port, output, cycles = '1', ...only] = process.argv.slice(2)
if (!port || !output) throw Error('Expected USB port, output JSONL file, cycles and optional case names')

async function measure({send,run}, revision) {
  const sample = await presentation(send)
  const info = await run(`[innerWidth,innerHeight,devicePixelRatio,navigator.userAgent]`)
  console.log(revision,info)
  await run('navigator.wakeLock?.request("screen").then(v=>{window.perfWake=v}).catch(()=>{})')
  try {
    for (let cycle=0; cycle<Number(cycles); ++cycle) for (const name of only.length ? only : Object.keys(scenarios)) {
      if (!Object.hasOwn(scenarios,name)) throw Error(name)
      if (await run('document.hidden')) throw Error('WebView backgrounded')
      await run('GlassRoam.show('+JSON.stringify(name)+')')
      await delay(name==='Roam' ? 2000 : 1050)
      for (const target of name==='Roam' ? [1,2,0,1,2,0] : [1]) {
        const box = await run(`(() => {
          if (document.hidden) throw Error('WebView backgrounded')
          const list = [...document.querySelectorAll(${JSON.stringify((name==='Roam'?'':'#sample ')+scenarios[name])})]
          const el = list[${scenarios[name].includes('radio')?target:name==='DateReel'?2:0}]
          if (!el) return null
          if (el.tagName==='INPUT') el.inputMode='none'
          if (el.getBoundingClientRect().top < 5) el.scrollIntoView({block:'center'})
          const {x,y,width:w,height:h} = el.getBoundingClientRect()
          return {x,y,w,h}
        })()`)
        if (!box?.w || !box.h) { console.log('No target', name); break }
        await run('('+instrument.toString()+')(undefined,'+(process.env.GLASS_PROFILE==='1')+')')
        await delay(550)
        await run('testProbe.begin()')
        await delay(55)
        const finish = sample?.()
        await interact({send,run}, name, box)
        await delay(name==='DateReel' ? 1400 : 860)
        const result = await run('testProbe.finish('+JSON.stringify(name)+','+target+')')
        const present = await finish?.(result.startAt)
        const row = {revision,cycle,name,target,...result,present}
        appendFileSync(output,JSON.stringify(row)+'\n')
        console.log(name, target, result.ok?'ok':'FAILED', result.down, result.up, result.fps, result.gap, result.uploads, result.hidden)
      }
    }
  } finally {
    await run('window.perfWake?.release()')
  }
}

await withBench(port, measure)
