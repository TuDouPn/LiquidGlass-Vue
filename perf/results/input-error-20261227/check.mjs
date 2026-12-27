import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { build, preview } from 'vite'
import { GlassInput } from '../../../dist-lib/liquidglass-vue.js'
import { launch, openTab, DESKTOP, PHONE, sleep } from '../../lib/cdp.mjs'

const html=await renderToString(createSSRApp({
  render:()=>h(GlassInput,{id:'mail',label:'Email',modelValue:'',error:'Already used',errorHideAfter:0})
}))
assert.match(html,/<input[^>]+aria-invalid="true"/)
assert.match(html,/Already used/)
assert.match(html,/for="mail"/)
console.log('SSR invalid label and message OK')
const outDir=mkdtempSync(join(tmpdir(),'glass-errors-'))
const config={root:import.meta.dirname,configFile:false,logLevel:'error',build:{outDir}}
let browser,server
try{
  await build(config)
  server=await preview({...config,preview:{host:'127.0.0.1',port:0}})
  browser=await launch()
  for(const mobile of [false,true]){
    const tab=await openTab(browser,{phone:mobile?{...PHONE,dpr:2}:DESKTOP})
    const {send,evaluate,on}=tab,errors=[]
    on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.exception?.description??e.exceptionDetails.text))
    on('Runtime.consoleAPICalled',e=>{if(['warning','error'].includes(e.type)) errors.push(e.args.map(a=>a.value??a.description))})
    if(mobile)await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
    await tab.goto(server.resolvedUrls.local[0])
    async function wait(expr,ms=2700) {
      try{await tab.waitFor(expr,ms)}catch(error){
        console.log(errors,await evaluate('({shown,failed,state,dom:field.outerHTML,description:description(),issues:issues()})'))
        throw error
      }
    }
    await wait('window.field && issues().at(-1)==="Server error" && description()==="Work address|Server error" && shown.join()==="true"')
    await evaluate('state.error="New error"')
    await wait('issues().at(-1)==="New error" && description()==="Work address|New error"')
    await sleep(2100)
    assert.deepEqual(await evaluate('shown'),[true])
    await evaluate('state.error=""')
    await wait('!issues().length && shown.join()==="true,false" && description()==="Work address" && !field.ariaInvalid')
    await evaluate('shown.length=0;submit()')
    await wait('field.ariaInvalid==="true" && issues().at(-1)==="Required" && description()==="Work address|Required"')
    assert.equal(await evaluate('document.activeElement===field'),true)
    const ax=await send('Accessibility.getFullAXTree')
    const box=ax.nodes.find(n=>n.role.value==='textbox')
    assert.ok(box.description.value.includes('Work address') && box.description.value.includes('Required'))
    assert.equal(await evaluate('failed.length'),1)
    await evaluate('window.firstPill=document.querySelector(".custom-error")')
    await sleep(200)
    await send('Input.insertText',{text:'me'})
    await wait('issues().at(-1)==="Invalid email" && description()==="Work address|Invalid email"')
    await evaluate('state.messages.typeMismatch="请填写有效的邮箱"')
    await wait('issues().at(-1)==="请填写有效的邮箱" && description()==="Work address|请填写有效的邮箱"')
    assert.deepEqual(await evaluate('shown'),[true])
    assert.ok(await evaluate('firstPill===document.querySelector(".custom-error") && issues().length===1'))
    await evaluate('state.duration=180')
    await wait('shown.join()==="true,false" && !issues().length')
    assert.equal(await evaluate('description()'),'Work address|请填写有效的邮箱')
    assert.equal(await evaluate('field.ariaInvalid'),'true')
    const hidden=await send('Accessibility.getFullAXTree')
    assert.ok(hidden.nodes.find(n=>n.role.value==='textbox').description.value.includes('请填写有效的邮箱'))
    await evaluate('state.duration=0;submit()')
    await wait('shown.join()==="true,false,true" && issues().at(-1)==="请填写有效的邮箱"')
    await evaluate('state.value="me@example.com"')
    await wait('!issues().length && !field.ariaInvalid && description()==="Work address" && shown.join()==="true,false,true,false"')
    await evaluate('state.pattern=".+@work[.]test"')
    await wait('field.validity.patternMismatch')
    await evaluate('submit()')
    await wait('issues().at(-1)==="Wrong domain"')
    await evaluate('state.error="Server wins"')
    await wait('issues().at(-1)==="Server wins" && description()==="Work address|Server wins"')
    await evaluate('state.error="";state.pattern=undefined')
    await wait('!issues().length && !field.ariaInvalid')
    await evaluate('field.setCustomValidity("No access");submit()')
    await wait('issues().at(-1)==="Blocked"')
    await evaluate('state.messages={}')
    await wait('issues().at(-1)==="No access"')
    await evaluate('field.form.addEventListener("reset",e=>e.preventDefault(),{once:true});field.form.reset()')
    await sleep(100)
    assert.equal(await evaluate('issues().at(-1)'),'No access')
    await evaluate('field.setCustomValidity("");field.form.reset()')
    await wait('!field.ariaInvalid && !issues().length')
    await evaluate('state.pattern=".+@work[.]test";state.value="bad";state.messages={patternMismatch:"Pattern first",typeMismatch:"Type first"}')
    await wait('field.validity.typeMismatch && field.validity.patternMismatch')
    await evaluate('submit()')
    await wait('issues().at(-1)==="Pattern first"')
    await evaluate('state.pattern=undefined')
    await wait('issues().at(-1)==="Type first"')
    await evaluate('state.value="ok@example.net"')
    await wait('!issues().length && !field.ariaInvalid')
    await evaluate('state.value="x";state.messages={typeMismatch:"LongError".repeat(12)}')
    await wait('field.value==="x"')
    await evaluate('submit()')
    await wait('issues().at(-1)?.startsWith("LongError")')
    await sleep(550)
    assert.ok(await evaluate('document.querySelector(".custom-error").scrollWidth<=field.closest(".glass-input-field").clientWidth'))
    await evaluate('document.querySelector("[data-glass-drop]").click()')
    await wait('!field.value && issues().at(-1)===field.validationMessage && field.validity.valueMissing')
    await evaluate('state.disabled=true')
    await wait('!issues().length && !field.ariaInvalid')
    await evaluate('state.disabled=false; state.duration=150;state.error="will unmount"')
    await wait('issues().at(-1)==="will unmount"')
    await evaluate('app.unmount()')
    const count=await evaluate('shown.length')
    await sleep(320)
    assert.equal(await evaluate('shown.length'),count)
    assert.deepEqual(errors,[])
    console.log(mobile?'touch, reduced motion':'desktop','native constraints, external errors, matching, persistence, timing, accessibility, reset, clear, disable and cleanup OK')
    await tab.close()
  }
}finally{await browser?.close();await server?.close();rmSync(outDir,{recursive:true,force:true})}
