// Measure repeated selections without remounting the production Roam tree.
// Start on Route at the top of the page. No trip fields are changed.
import { writeFileSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
import { withProductionRoam } from './webview.mjs'
import { presentation } from './present.mjs'
import { interact } from './probe.mjs'

const [port, file] = process.argv.slice(2)
if (!port || !file || !process.env.ANDROID_SERIAL) throw Error('Expected ANDROID_SERIAL, USB port and JSON output path')

function prepare(index) {
  const el = document.querySelectorAll('header [role=radio]')[index]
  if (document.hidden || !el || el.getAttribute('aria-checked') === 'true') return
  const {x,y,width:w,height:h} = el.getBoundingClientRect()
  if (y<=0 || document.elementFromPoint(x+w/2,y+h/2)?.closest('[role=radio]')!==el) return
  window.__lgTabTiming = new Promise(resolve => {
    const listener = event => {
      const time = event.timeStamp
      const check = () => {
        if (el.getAttribute('aria-checked') === 'true') resolve([time, performance.now()-time])
        else if (performance.now()-time < 900) requestAnimationFrame(check)
        else resolve(null)
      }
      requestAnimationFrame(check)
    }
    window.addEventListener('pointerdown', listener, {capture:true, once:true})
    setTimeout(() => {
      window.removeEventListener('pointerdown', listener, true)
      resolve(null)
    }, 1600)
  })
  return {x,y,w,h}
}

await withProductionRoam(port, async client => {
  const {send,run} = client
  const sample = await presentation(send)
  const active = "document.querySelector('.panels>section:not([inert])')?.dataset.page"
  if (await run(active) !== 'route') throw Error('Start on Route')
  const rows = []
  try {
    for (const index of [1,2,0,1,2,0,1,2,0]) {
      const box = await run('('+prepare.toString()+')('+index+')')
      if (!box) throw Error('Unexpected tab state or position')
      const finish = sample()
      await interact(client, 'Tabs', box)
      await wait(970)
      const timing = await run('window.__lgTabTiming')
      if (!timing) throw Error('Missing tap or state update')
      const [time,state] = timing
      const p = await finish(time)
      const target = await run(active)
      if (target !== ['route','pack','plan'][index] || await run('document.hidden')) throw Error('Tab not selected in foreground')
      console.log(target,p.fps,p.gap,Math.round(state))
      rows.push({target,state,p})
      await wait(320)
    }
    writeFileSync(file,JSON.stringify(rows),{flag:'wx'})
  } finally {
    await run('delete window.__lgTabTiming')
  }
})
