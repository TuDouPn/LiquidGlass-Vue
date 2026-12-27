// Isolated production build of the public API. No site stylesheet or Tailwind reset.
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, preview } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { GlassDialog, GlassDialogClose, GlassDialogFooter } from '../../../dist-lib/liquidglass-vue.js'
import { launch, openTab, DESKTOP, PHONE, sleep } from '../../lib/cdp.mjs'
const html = await renderToString(createSSRApp({
  render:()=>h(GlassDialog,{modelValue:true,inline:true,title:'Hello',alert:true},{
    actions:()=>h(GlassDialogFooter,{},()=>[
      h(GlassDialogClose,{},()=>'Back'),h(GlassDialogClose,{variant:'destructive'},()=>'Delete'),
    ]),
  }),
}))
assert.match(html,/role="alertdialog"/)
assert.equal(html.match(/<button\b/g)?.length,2)
assert.match(html,/Delete/)
console.log('SSR inline alert and custom footer OK')
const outDir = mkdtempSync(join(tmpdir(),'dialog-actions-'))
const config = {root:import.meta.dirname, configFile:false, logLevel:'error', build:{outDir}}
const layouts = []
let server, browser
try {
  await build(config)
  server = await preview({...config, preview:{host:'127.0.0.1',port:0}})
  browser = await launch()
  for (const mobile of [false,true]) {
    const tab = await openTab(browser,{phone:mobile?{...PHONE,width:320,dpr:2}:DESKTOP})
    const { evaluate, send, on, waitFor } = tab
    const errors=[]
    on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.exception?.description ?? e.exceptionDetails.text))
    on('Runtime.consoleAPICalled',e=>{
      if (['warning','error'].includes(e.type)) errors.push(e.args.map(a=>a.value??a.description))
    })
    if(mobile) await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
    await tab.goto(server.resolvedUrls.local[0])
    await waitFor('window.sample')
    async function wait(expr) {
      try { await waitFor(expr,3000) } catch(e) {
        console.log(errors,await evaluate('({sample,active:document.activeElement?.textContent?.slice(0,100),body:document.body.innerText.slice(-100),buttons:pane()&&layout()})'))
        throw e
      }
    }
    async function open() {
      await evaluate('launch.focus();launch.click()')
      await wait('pane() && !pane().hasAttribute("data-starting-style")')
      await sleep(mobile?280:680)
    }
    async function key(key,code) {
      for (const type of ['rawKeyDown','keyUp']) await send('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:code})
    }
    async function press(expr) {
      const [x,y]=await evaluate('(()=>{const b=('+expr+').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()')
      if (mobile) {
        await tab.touch('touchStart',x,y)
        await tab.touch('touchEnd')
      } else {
        await tab.mouse('mousePressed',x,y)
        await tab.mouse('mouseReleased',x,y)
      }
    }
    async function check(name, count, stacked) {
      await sleep(100)
      const rows=await evaluate('layout()')
      layouts.push({mobile,name,rows})
      console.log(name,rows.map(b=>[b.x,b.y,b.width,b.height,b.overflow]))
      assert.equal(rows.length,count)
      assert.ok(rows.every(b=>b.height>=47.5 && b.width>0 && b.overflow<=1 && b.x>=0 && b.x+b.width<=(mobile?320:1440)))
      assert.ok(rows.every(b=>Math.abs(b.width-rows[0].width)<1))
      for(let i=1;i<count;i++) assert.ok(stacked ? rows[i].y+rows[i].height<rows[i-1].y : rows[i].x>=rows[i-1].x+rows[i-1].width && rows[i].y===rows[0].y)
    }
    await open()
    await check('short',2,false)
    await evaluate('sample.label="Confirm the updated release notes"')
    await check('long',2,true)
    await evaluate('sample.label="LongWord".repeat(14)')
    await check('unbroken',2,true)
    await evaluate('sample.label="Save";sample.stack=true')
    await check('stack',2,true)
    await evaluate('sample.cancel="";sample.stack=undefined')
    await check('single',1,false)
    await evaluate('sample.cancel="Cancel"')
    await press('ok()')
    await wait('ok().ariaBusy==="true" && ok().textContent==="Saving…" && document.querySelector("#body").dataset.busy==="true"')
    await evaluate('ok().click();buttons()[0].click()')
    await key('Escape',27)
    if (mobile) {
      await tab.touch('touchStart',5,5)
      await tab.touch('touchEnd')
    } else {
      await tab.mouse('mousePressed',5,5)
      await tab.mouse('mouseReleased',5,5)
    }
    await sleep(160)
    assert.deepEqual(await evaluate('[sample.calls,sample.open,sample.closes]'), [1,true,0])
    await evaluate('tasks[0].reject(Error("offline"))')
    await wait('pane()?.querySelector("[role=alert]")?.textContent==="Please retry" && !ok().ariaBusy')
    assert.deepEqual(await evaluate('[...sample.errors]'),['offline'])
    await evaluate('ok().click()')
    await wait('!pane().querySelector("[role=alert]") && ok().ariaBusy==="true"')
    await evaluate('tasks[1].resolve()')
    await wait('!pane() && document.activeElement===launch')
    assert.deepEqual(await evaluate('[sample.calls,sample.closes]'),[2,1])
    await evaluate('sample.alert=true;sample.footer="three"')
    await open()
    await check('three',3,true)
    await wait('pane().role==="alertdialog" && document.activeElement===buttons()[0]')
    await evaluate('sample.stack=false')
    await check('row',3,false)
    await evaluate('sample.stack=undefined; ok().click()')
    await wait('ok().ariaBusy==="true"')
    await evaluate('sample.open=false')
    await wait('!pane()')
    await open()
    await evaluate('tasks[2].resolve()')
    await sleep(220)
    assert.ok(await evaluate('sample.open && !ok().ariaBusy'))
    await evaluate('sample.footer="default";sample.mode="throw"')
    await evaluate('ok().click()')
    await wait('sample.open && sample.errors.join()==="offline,sync" && !!pane().querySelector("[role=alert]")')
    await evaluate('sample.mode="sync"')
    await evaluate('ok().click()')
    await wait('!pane()')
    await evaluate('sample.mode="async";sample.alert=false;sample.tall=true')
    await open()
    await evaluate('ok().scrollIntoView({block:"nearest",behavior:"instant"})')
    await wait('ok().getBoundingClientRect().bottom<=innerHeight && pane().getBoundingClientRect().top>=0')
    await evaluate('ok().click()')
    await wait('ok().ariaBusy==="true"')
    await evaluate('sample.open=false')
    await wait('!pane()')
    await evaluate('sample.tall=false; sample.footer="custom"')
    await open()
    await evaluate('tasks[3].reject(Error("stale"))')
    await sleep(150)
    assert.ok(await evaluate('sample.open && !pane().querySelector("[role=alert]") && sample.errors.length===2 && buttons().length===1'))
    await evaluate('own.click()')
    await wait('!pane()')
    await evaluate('sample.mode="handler"; sample.footer="default"')
    await open()
    await evaluate('ok().click()')
    await wait('ok().ariaBusy==="true"')
    await evaluate('sample.mounted=false')
    await wait('!pane()')
    await evaluate('tasks[4].reject(Error("unmounted"))')
    await sleep(150)
    assert.equal(await evaluate('sample.errors.length'),2)
    assert.deepEqual(errors,[])
    console.log(mobile?'Mobile touch':'Desktop mouse','layout, pending, retry, reentry, alert focus, sync throw and custom actions OK')
    await tab.close()
  }
  writeFileSync(new URL('layouts.json',import.meta.url),JSON.stringify(layouts,null,2)+'\n')
} finally {
  await browser?.close()
  await server?.close()
  rmSync(outDir,{recursive:true,force:true})
}
