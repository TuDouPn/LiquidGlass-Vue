// Run from the repository root after npm run build:lib.
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { build, preview } from 'vite'
import { GlassSelect } from '../../../dist-lib/liquidglass-vue.js'
import { launch, openTab, DESKTOP, sleep } from '../../lib/cdp.mjs'

const errors = []
const options = [{value:'a',label:'Alpha'}, {value:'b',label:'Beta'}]
for (const [props, label] of [[{},'Pick'], [{defaultValue:'b'},'Beta'], [{defaultValue:'b',modelValue:null},'Pick'],
  [{modelValue:'a',defaultValue:'b'},'Alpha'], [{defaultValue:'b',compact:true},'Beta']]) {
  const app = createSSRApp({render: () => h(GlassSelect, {label:'Team', options, placeholder:'Pick', ...props})})
  app.config.warnHandler = msg => errors.push(msg)
  const html = await renderToString(app)
  assert.ok(html.match(/<button[^>]+>[\s\S]*?<\/button>/)?.[0].includes(label), label)
}
assert.deepEqual(errors, [])
console.log('SSR: omitted, default, controlled null, controlled value and compact OK')

const outDir = mkdtempSync(join(tmpdir(), 'glass-select-'))
const config = { root:import.meta.dirname, configFile:false, logLevel:'error', build:{outDir} }
let browser, server
try {
  await build(config)
  server = await preview({...config, preview:{host:'127.0.0.1',port:0}})
  browser = await launch()
  const tab = await openTab(browser, {phone:DESKTOP})
  const { evaluate, send, on } = tab
  on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.exception?.description ?? e.exceptionDetails.text))
  on('Runtime.consoleAPICalled', e => {
    if (['warning','error'].includes(e.type)) errors.push(e.args.map(a => a.value ?? a.description))
  })
  await tab.goto(server.resolvedUrls.local[0])
  async function wait(expr) {
    try { await tab.waitFor(expr, 3500) } catch (error) {
      console.error(errors, await evaluate('({trigger:trigger()?.textContent,visible:names(),field:value(),changes})'))
      throw error
    }
  }
  async function key(key, code) {
    for (const type of ['rawKeyDown','keyUp']) await send('Input.dispatchKeyEvent', { type,key,code:key,windowsVirtualKeyCode:code })
  }
  async function open() {
    await evaluate('trigger().focus()')
    await key('ArrowDown',40)
    await wait('rows().length===3')
    await sleep(420)
  }
  async function search(text, expected) {
    await evaluate('(()=>{const el=document.querySelector("[data-glass-popup] input");el.focus();el.select()})()')
    await send('Input.insertText',{text})
    await wait('names()==='+JSON.stringify(expected))
  }
  async function choose(index) {
    await evaluate('rows()['+index+'].click()')
    await wait('trigger().getAttribute("aria-expanded")==="false"')
    await sleep(500)
  }
  await wait('trigger().textContent.trim()==="Beta" && value()==="b"')
  await evaluate('state.options[1].label="Bravo"')
  await wait('trigger().textContent.trim()==="Bravo"')
  await open()
  await wait('rows()[1].querySelector("[data-checked=true]") && rows()[1].ariaSelected==="true"')
  await search('CAFE','Bravo')
  await search('south','Bravo,Gamma')
  await search('decoration','')
  await wait('document.body.innerText.includes("Not found: decoration")')
  await search('audit','Gamma')
  await evaluate('rows()[0].click()')
  await wait('trigger().ariaExpanded==="true" && value()==="b" && !changes.length')
  await search('sheji','Alpha')
  await evaluate('state.options[0].keywords[0]="updated"')
  await wait('!names()')
  await evaluate('state.options[0].keywords[0]="sheji"')
  await wait('names()==="Alpha"')
  await search('美术','Alpha')
  await search('design','Alpha')
  await key('ArrowDown',40)
  await key('Enter',13)
  await wait('value()==="a" && trigger().textContent.trim()==="Alpha"')
  await sleep(500)
  assert.deepEqual(await evaluate('changes'), ['a'])
  await evaluate('document.querySelector("form").reset()')
  await wait('value()==="b" && trigger().textContent.trim()==="Bravo"')
  assert.deepEqual(await evaluate('changes'), ['a','b'])
  await evaluate('state.initial="a"')
  await wait('value()==="b"')
  await evaluate('document.querySelector("form").reset()')
  await wait('value()==="a" && trigger().textContent.trim()==="Alpha"')
  assert.deepEqual(await evaluate('changes'), ['a','b','a'])
  console.log('Rich text, group, keywords, disabled, empty, keyboard, label edits, submit and reset OK')
  await evaluate('state.controlled=true; state.version++; changes.length=0')
  await wait('trigger().textContent.trim()==="Pick" && !value()')
  await open()
  await choose(0)
  assert.deepEqual(await evaluate('changes'), ['a'])
  await wait('trigger().textContent.trim()==="Pick" && !value()')
  await evaluate('state.value="b"')
  await wait('value()==="b" && trigger().textContent.trim()==="Bravo"')
  await open()
  await wait('rows()[1].ariaSelected==="true" && rows()[1].querySelector("[data-checked=true]")')
  await key('Escape',27)
  await sleep(500)
  await evaluate('state.version++; state.controlled=false; state.initial=undefined;changes.length=0')
  await wait('trigger().textContent.trim()==="Pick" && !value()')
  await open()
  await search('barista','Bravo')
  await choose(0)
  await wait('value()==="b"')
  await evaluate('document.querySelector("form").reset()')
  await wait('!value() && trigger().textContent.trim()==="Pick"')
  assert.deepEqual(await evaluate('changes'), ['b',null])
  await evaluate('state.version++;state.initial="b";state.compact=true;state.custom=true')
  await wait('trigger().textContent.trim()==="Team b" && value()==="b"')
  assert.deepEqual(errors, [])
  console.log('Controlled refusal, external update, reset to null, compact and itemToLabel OK')
} finally {
  await browser?.close()
  await server?.close()
  rmSync(outDir,{recursive:true,force:true})
}
