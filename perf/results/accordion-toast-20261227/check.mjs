import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, preview } from 'vite'
import { launch, openTab, DESKTOP, sleep } from '../../lib/cdp.mjs'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { GlassAccordion, GlassToaster } from '../../../dist-lib/liquidglass-vue.js'
const html = await renderToString(createSSRApp({render:()=>[
  h(GlassAccordion,{items:[{value:'a',title:'One',content:'Test'}],labels:{close:'Close answer'}}),
  h(GlassToaster,{title:'Messages',shortcut:null}),
]}))
assert.ok(html.includes('aria-label="Close answer"') && html.includes('aria-label="上一项"'))
console.log('SSR and partial label fallback OK')
const outDir=mkdtempSync(join(tmpdir(),'accordion-toast-'))
const config={root:import.meta.dirname,configFile:false,logLevel:'error',build:{outDir}}
let browser,server
try {
  await build(config)
  server=await preview({...config,preview:{host:'127.0.0.1',port:0}})
  browser=await launch()
  const tab=await openTab(browser,{phone:DESKTOP})
  const {send,on,evaluate}=tab
  const errors=[]
  on('Runtime.exceptionThrown', e=>errors.push(e.exceptionDetails.exception?.description ?? e.exceptionDetails.text))
  on('Runtime.consoleAPICalled',e=>{
    if(['warning','error'].includes(e.type)) errors.push(e.args.map(a=>a.value??a.description))
  })
  await tab.goto(server.resolvedUrls.local[0])
  const wait=async expr=>{
    try { await tab.waitFor(expr,2600) } catch(error) {
      console.error(errors,await evaluate(`({focus:document.activeElement.outerHTML.slice(0,140),
        text:document.body.innerText.slice(0,300),expanded:triggers().map(t=>t.ariaExpanded),
        controls:controls().map(c=>[c.ariaLabel,c.disabled,c.inert]),region:region()?.outerHTML.slice(0,180)})`))
      throw error
    }
  }
  async function key(key,code,modifiers=0) {
    for(const type of ['keyDown','keyUp']) await send('Input.dispatchKeyEvent',{
      key, type, modifiers, code:key===' '?'Space':key, windowsVirtualKeyCode:code,
      text:type==='keyDown'?(key==='Enter'?'\r':key===' '?' ':''):'',
    })
  }
  async function accessible(expr) {
    const {result}=await send('Runtime.evaluate',{expression:expr})
    const {nodes}=await send('Accessibility.getPartialAXTree',{objectId:result.objectId,fetchRelatives:false})
    return nodes[0]?.ignored ? null : nodes[0]?.name?.value
  }
  await wait('triggers().length===3 && controls().length===3')
  assert.deepEqual(await evaluate('controls().map(c=>c.ariaLabel)'),['上一项','下一项','关闭'])
  await wait('controls().every(c=>c.inert)')
  await evaluate('triggers()[0].focus()')
  await key('ArrowDown',40)
  await wait('document.activeElement===triggers()[2] && !sample.opened.length')
  await key('Home',36)
  await key('Enter',13)
  await wait('panel() && document.activeElement===panel() && triggers()[0].getAttribute("aria-controls")===panel().id')
  assert.equal(await accessible('panel()'),'One')
  await evaluate('controls()[1].focus();window.same=controls()[1];sample.en=true')
  await wait('same===controls()[1] && document.activeElement===same && same.ariaLabel==="Next item"')
  assert.equal(await accessible('controls()[1]'),'Next item')
  await key('Enter',13)
  await wait('sample.opened.join()==="2" && document.activeElement===panel()')
  await evaluate('document.querySelector("#inside").focus()')
  await key('Home',36)
  assert.equal(await evaluate('document.activeElement.id'),'inside')
  await key('Escape',27)
  await wait('!sample.opened.length && document.activeElement===triggers()[2]')
  await key(' ',32)
  await wait('panel() && document.activeElement===panel()')
  await evaluate('controls()[2].focus()')
  await key('Enter',13)
  await wait('!sample.opened.length && document.activeElement===triggers()[2]')
  await evaluate('sample.tiles=true')
  await wait('!controls().length')
  await evaluate('triggers()[0].focus()')
  await key('End',35)
  await key('Enter',13)
  await key('ArrowUp',38)
  await key(' ',32)
  await wait('sample.opened.length===2 && document.activeElement===triggers()[0]')
  console.log('Accordion AX names, locale change, disabled skip, key navigation, close, focus, input and multi tiles OK')

  await evaluate('sample.en=false;start.focus();start.click()')
  await wait('toasts().length===1 && announce("polite")==="Saved. Draft stored"')
  await wait('region().ariaLabel==="通知" && findButton("关闭通知") && document.activeElement===start')
  await evaluate('window.firstToast=toasts()[0];sample.en=true')
  await wait('firstToast===toasts()[0] && region().ariaLabel==="Messages" && findButton("Dismiss message")')
  assert.equal(await accessible('region()'),'Messages')
  assert.equal(await accessible('findButton("Dismiss message")'),'Dismiss message')
  await evaluate('sample.region="Inbox";queue.error("Cannot save")')
  await wait('region().ariaLabel==="Inbox" && announce("assertive")==="Cannot save" && toasts().length===2')
  await wait('toasts()[1].inert && !toasts()[0].inert')
  assert.equal(await accessible('toasts()[1]'),null)
  await key('F6',117)
  await wait('document.activeElement===toasts()[0] && region().hasAttribute("data-listed") && !toasts()[1].inert')
  await evaluate('findButton("Collapse").focus()')
  await key('Enter',13)
  await wait('!region().hasAttribute("data-listed") && document.activeElement===toasts()[0]')
  await key(' ',32)
  await wait('region().hasAttribute("data-listed") && !toasts()[1].inert')
  await evaluate('findButton("Remove all").focus()')
  await key('Enter',13)
  await wait('!toasts().length && document.activeElement===start')
  await sleep(500)
  await evaluate('sample.shortcut="F8";start.click()')
  await wait('region().getAttribute("aria-keyshortcuts")==="F8"')
  await key('F8',119)
  await wait('document.activeElement===toasts()[0]')
  await evaluate('window.focusedToast=document.activeElement;queue.info("Another")')
  await wait('region().hasAttribute("data-listed") && !focusedToast.inert && document.activeElement===focusedToast')
  await key('Escape',27)
  await wait('toasts().length===1 && document.activeElement===toasts()[0]')
  await key('F8',119)
  await wait('document.activeElement===start')
  await key('F8',119)
  await key('Escape',27)
  await wait('!toasts().length && document.activeElement===start')
  await sleep(450)
  await evaluate('sample.shortcut=null;queue.info("Pinned",{dismissible:false})')
  await wait('toasts().length===1 && !region().hasAttribute("aria-keyshortcuts") && !findButton("Dismiss message")')
  await evaluate('toasts()[0].focus()')
  await key('Escape',27)
  assert.equal(await evaluate('toasts().length'),1)
  await evaluate('queue.dismiss()')
  await sleep(400)
  await evaluate('queue.info("Backup",{action:{label:"Retry",onAction:()=>new Promise(resolve=>window.finish=resolve)}})')
  await wait('document.querySelector("[data-slot=toast-action]")')
  await evaluate('document.querySelector("[data-slot=toast-action]").click()')
  await wait('announce("polite")==="Working now"')
  await evaluate('finish()')
  await wait('!toasts().length')
  assert.deepEqual(errors,[])
  console.log('Toast AX names, no focus theft, collapsed stack, F6/F8, Escape, clear, return, live and pending announcements OK')
}finally{
  await browser?.close()
  await server?.close()
  rmSync(outDir,{recursive:true,force:true})
}
