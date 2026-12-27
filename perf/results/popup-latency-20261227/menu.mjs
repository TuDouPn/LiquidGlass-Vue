// Check the compound menu, including a portalled submenu and focus after dismissal.
import assert from 'node:assert/strict'
import {launch,openTab,PHONE,DESKTOP,sleep} from '../../lib/cdp.mjs'
import {PROBE} from '../../kit/measure.mjs'
import {centre,perform} from '../../kit/pages.mjs'

const browser=await launch()
try{
  for(const mobile of [false,true]){
    const config=mobile?
      "localStorage.setItem('liquidglass-vue-language','zh-CN');localStorage.setItem('liquidglass-vue-theme','dark')":
      "const orig=WebGL2RenderingContext.prototype.getExtension; WebGL2RenderingContext.prototype.getExtension=function(k){return k==='KHR_parallel_shader_compile'?null:orig.call(this,k)}"
    const tab=await openTab(browser,{phone:mobile?{...PHONE,dpr:2}:DESKTOP,inject:[config,PROBE]})
    const {send,evaluate,waitFor,on}=tab
    const errors=[]
    on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.exception?.description??e.exceptionDetails.text))
    on('Runtime.consoleAPICalled',e=>{if(['error','warning'].includes(e.type))errors.push(e.args.map(a=>a.description??a.value))})
    await send('Network.setBlockedURLs',{urls:['*api.github.com*','*v.akalan.dev*']})
    await tab.goto((process.argv[2]??'http://127.0.0.1:5222')+'/components/menu')
    await waitFor('document.querySelector(".docs-primary .demo-stage button")',20000)
    await centre(tab)
    await waitFor('document.querySelector(".docs-primary .demo-stage button[data-glass-ready]")',20000)
    await sleep(450)
    await evaluate(`window.button=document.querySelector('.docs-primary .demo-stage button')
      window.visibleItems=()=>[...document.querySelectorAll('[role=menuitem]')].filter(el=>el.checkVisibility({opacityProperty:true,visibilityProperty:true}))
      window.hasItem=text=>visibleItems().some(el=>el.textContent.trim()===text)`)
    const activate=async target=>{
      await perform(tab,{steps:[[mobile?'tap':'focus',target]]})
      if(!mobile){
        await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r'})
        await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13})
      }
    }
    const open=()=>activate({sel:'button'})
    await open()
    const trigger=mobile?'移动到':'Move to', target=mobile?'归档':'Archive'
    try{await waitFor('hasItem('+JSON.stringify(trigger)+')',8000)}
    catch(e){console.log(errors,await evaluate('({button:button.outerHTML.slice(0,280),items:visibleItems().map(i=>i.textContent)})'));throw e}
    await sleep(850)
    const item=text=>({sel:'[role=menuitem]',page:true,text})
    if(mobile)await activate(item(trigger))
    else{
      for(let i=0;i<5;i++){
        if(await evaluate("visibleItems().some(el=>el.textContent.trim()==='Move to' && el.hasAttribute('data-highlighted'))"))break
        await perform(tab,{steps:[['key','ArrowDown'],['wait',80]]})
      }
      await perform(tab,{steps:[['key','ArrowRight']]})
    }
    try{await waitFor('hasItem('+JSON.stringify(target)+')',5000)}
    catch(e){console.log(errors,await evaluate(`(()=>{
      const chain=[]
      for(let el=document.activeElement;el;el=el.parentElement){
        const cs=getComputedStyle(el),b=el.getBoundingClientRect()
        chain.push([el.dataset.slot,el.role,el.tagName,cs.opacity,cs.visibility,cs.display,b.x,b.y,b.width,b.height,cs.getPropertyValue('--glass-out'),cs.getPropertyValue('--glass-list-opacity')].join('/'))
      }
      return {chain,items:[...document.querySelectorAll('[role=menuitem]')].map(i=>i.textContent)}
    })()`));throw e}
    await sleep(450)
    const box=await evaluate('visibleItems().find(el=>el.textContent.trim()==='+JSON.stringify(target)+').getBoundingClientRect().toJSON()')
    assert.ok(box.left>=-1&&box.right<=await evaluate('innerWidth+1')&&box.top>=-1&&box.bottom<=await evaluate('innerHeight+1'))
    if(mobile)await activate(item(target))
    else{
      await perform(tab,{steps:[['key','ArrowDown'],['wait',120]]})
      await activate(item(target))
    }
    const label=mobile?'已移到归档':'Moved to archive'
    await waitFor("document.querySelector('.docs-primary .demo-stage [role=status]').textContent.trim()==="+JSON.stringify(label)+" && button.getAttribute('aria-expanded')!=='true'",5000)
    await sleep(900)
    await open()
    await waitFor('visibleItems().length>=5')
    await perform(tab,{steps:[['key','Escape']]})
    await waitFor("document.activeElement===button && button.getAttribute('aria-expanded')!=='true' && !visibleItems().length")
    assert.deepEqual(await evaluate('__kit.glErrors()'),[])
    assert.deepEqual(errors,[])
    console.log(mobile?'zh-CN dark touch':'English keyboard, no parallel compilation',label,'Escape and focus OK')
    await tab.close()
  }
}finally{await browser.close()}
