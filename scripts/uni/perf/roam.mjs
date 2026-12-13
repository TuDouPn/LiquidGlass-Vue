// Each action runs on the real Roam tree, including all its retained panels.
// --bench disables localStorage so a test cannot overwrite the user's trip.
import { appendFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { instrument, interact } from './probe.mjs'
import { withBench } from './webview.mjs'
import { presentation } from './present.mjs'

const [port, file, cycles = '1', ...only] = process.argv.slice(2)
if (!port || !file) throw Error('Expected USB port and a new JSONL output file')
const more = 'header [data-slot=menu-trigger]'
const people = '[aria-label="增加人数"]'
const next = '.glass-carousel-arrow.is-next'
// tab, target, observable result. Passive views are measured via their actual controls.
const cases = {
  Tabs: [0, 'header [role=radio]', () => !!document.querySelector('[data-page=pack]:not([inert])'), 1],
  Menu: [0, more, () => !!document.querySelector('[role=menu]')],
  Dialog: [0, '[role=menuitem]', () => !!document.querySelector('[role=dialog]')],
  Carousel: [0, next, () => !!document.querySelector('.glass-carousel-item[data-active][aria-label="大理"]')],
  Badge: [0, next, () => document.querySelector('[data-page=route] .sr-only')?.textContent.includes('云南')],
  Search: [0, '.searchbox input', () => document.querySelector('.searchbox input').value==='路'],
  SwipeList: [0, '.glass-swipe-card', () => !!document.querySelector('.glass-swipe-row[data-open]')],
  Toaster: [0, '.glass-swipe-action', () => !!document.querySelector('[data-slot=toast]')],
  Popover: [0, '[data-slot=popover-trigger]', () => document.querySelector('[data-slot=popover-trigger]').getAttribute('aria-expanded')==='true'],
  Button: [0, '[data-page=route] .cta', () => !!document.querySelector('[data-page=plan]:not([inert])')],
  DropdownMenu: [1, '[data-page=pack] [data-slot=menu-trigger]', () => !!document.querySelector('[role=menu]')],
  Input: [1, 'input[data-slot=input]', () => document.querySelector('input[data-slot=input]').value==='路'],
  Checkbox: [1, '[role=checkbox]', () => document.querySelector('[role=checkbox]').getAttribute('aria-checked')==='false'],
  SlideToConfirm: [1, '[data-page=pack] [role=slider]', () => document.querySelector('[data-page=pack] [role=slider]').dataset.state==='success'],
  ButtonGroup: [2, people, () => document.querySelector('.people').textContent.includes('3')],
  Card: [2, people, () => document.querySelectorAll('.ticket b')[1].textContent.includes('3')],
  Counter: [2, people, () => document.querySelector('.ticket .sr-only').textContent.replace(/\D/g,'')==='2400'],
  DateReel: [2, '[role=spinbutton]', () => document.querySelector('.ticket b').textContent!==window.initialDate, 2],
  Select: [2, '[data-slot=select-trigger]', () => document.querySelector('[data-slot=select-trigger]').getAttribute('aria-expanded')==='true'],
  Slider: [2, '[data-slot=slider-track]', () => document.querySelector('input[role=slider]').valueAsNumber!==800],
  Switch: [2, '[role=switch]', () => document.querySelector('[role=switch]').getAttribute('aria-checked')==='true'],
  Accordion: [2, '[data-slot=accordion-trigger]', () => document.querySelector('[data-slot=accordion-trigger]').getAttribute('aria-expanded')==='true'],
  ActionButton: [2, '[data-page=plan] button[aria-busy]', () => document.querySelector('[data-page=plan] button[aria-busy]').dataset.state!=='idle'],
}

await withBench(port, async (client,revision) => {
  const {run} = client
  const sample = await presentation(client.send)
  await run('navigator.wakeLock?.request("screen").then(v=>{window.perfWake=v}).catch(()=>{})')
  try {
    for (let cycle=0; cycle<Number(cycles); cycle++) for (const name of only.length ? only : Object.keys(cases)) {
      const [tab,selector,read,index=0] = cases[name]
      if (await run('document.hidden')) throw Error('WebView backgrounded')
      await run("GlassRoam.show('Roam')")
      await delay(1150)
      if (tab) await run(`document.querySelectorAll('header [role=radio]')[${tab}].click()`)
      if (name==='Dialog') await run(`document.querySelector('${more}').click()`)
      if (name==='Toaster') await run("document.querySelector('.glass-swipe-toggle').click()")
      await delay(950)
      const target = name==='Dialog' ? "[...document.querySelectorAll('[role=menuitem]')].find(el=>el.textContent.includes('关于漫游'))"
        : 'document.querySelectorAll('+JSON.stringify(selector)+')['+index+']'
      const ready = await run(`(() => {
        const el = ${target}
        if (!el) return false
        if (el.tagName==='INPUT') el.inputMode='none'
        const r = el.getBoundingClientRect()
        if (r.top<42 || r.bottom>innerHeight-36) el.scrollIntoView({block:'center'})
        window.initialDate = document.querySelector('.ticket b').textContent
        return true
      })()`)
      if (!ready || await run('('+read+')()')) { console.log(name,'check fixture'); continue }
      await delay(600)
      await run('('+instrument+')('+read+','+(process.env.GLASS_PROFILE==='1')+')')
      await delay(550)
      const box = await run(`(() => {
        const {x,y,width:w,height:h} = (${target}).getBoundingClientRect()
        testProbe.begin()
        return {x,y,w,h}
      })()`)
      await delay(55)
      const finish = sample?.()
      await interact(client,name,box)
      await delay(name==='DateReel' ? 1400 : 860)
      const result = await run('testProbe.finish('+JSON.stringify(name)+',0)')
      const present = await finish?.(result.startAt)
      const row = {revision,cycle,name,...result,present}
      appendFileSync(file,JSON.stringify(row)+'\n')
      console.log(name,result.ok?'ok':'FAILED',result.response,result.fps,result.gap,result.uploads)
    }
  } finally { await run('window.perfWake?.release()') }
})
