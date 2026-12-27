// Run from the repository root after building the public package.
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {build,preview} from 'vite'
import {launch,openTab,DESKTOP,PHONE,sleep} from '../../lib/cdp.mjs'

const out=mkdtempSync(join(tmpdir(),'popup-rows-'))
const config={root:import.meta.dirname,configFile:false,logLevel:'error',build:{outDir:out}}
let server,browser
const evidence=[]
try{
 await build(config)
 server=await preview({...config,preview:{host:'127.0.0.1',port:0}})
 browser=await launch()
 for(const mode of ['keys','touch','fallback']){
  const touch=mode==='touch'
  const errors=[]
  const tab=await openTab(browser,{phone:touch?{...PHONE,dpr:2}:DESKTOP,inject:mode==='fallback'?[
    `const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...args){return k==='webgl2'?null:get.call(this,k,...args)}`]:[]})
  const {send,on,evaluate}=tab
  on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.exception?.description??e.exceptionDetails.text))
  on('Runtime.consoleAPICalled',e=>{if(['error','warning'].includes(e.type))errors.push(e.args.map(a=>a.value??a.description))})
  if(mode==='fallback')await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
  await tab.goto(server.resolvedUrls.local[0])
  const wait=async (test,ms=5000)=>{
    try{await tab.waitFor(test,ms)}catch(e){
      console.log(mode,errors,await evaluate(`({active:active(),count:rows().length,events:state.events,value:formValue(),focused:document.activeElement?.outerHTML.slice(0,180),panel:popup()?.outerHTML.slice(0,530)})`))
      throw e
    }
  }
  const key=async(key,code)=>{
    for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key,code:key==='z'?'KeyZ':key,windowsVirtualKeyCode:code,text:type==='keyDown'?(key==='Enter'?'\r':key==='z'?'z':''):''})
  }
  async function tap(expr){
    const [x,y]=await evaluate('(()=>{const r='+expr+'.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()')
    await tab.touch('touchStart',x,y);await sleep(35);await tab.touch('touchEnd')
  }
  async function open(){
    if(touch)await tap('trigger()')
    else{await evaluate('trigger().focus()');await key('Enter',13)}
    await wait('popup() && rows().length===state.entries.length && !popup().hasAttribute("data-glass-arriving")')
    await sleep(touch?1200:350)
    await wait('rows()[0].checkVisibility({opacityProperty:true,visibilityProperty:true})')
    const snap=await evaluate(`(()=>{
      window.list=popup().querySelector(state.menu?'[data-glass-list]':'[role=listbox]')
      const panel=popup(),rect=panel.getBoundingClientRect(),c=panel.querySelector('canvas')
      return {menu:state.menu,count:rows().length,unique:new Set(rows().map(r=>r.id)).size,disabled:rows()[1].ariaDisabled,
        role:panel.role||panel.getAttribute('role'),top:rect.top,bottom:rect.bottom,view:innerHeight,height:list.clientHeight,scroll:list.scrollHeight,
        room:getComputedStyle(panel).getPropertyValue('--available-height'),overflow:getComputedStyle(list).overflowY,canvas:[c.width,c.height]}
    })()`)
    evidence.push({mode,...snap})
    console.log(mode,snap)
    assert.equal(snap.count,80)
    assert.equal(snap.unique,80)
    assert.equal(snap.disabled,'true')
    assert.ok(snap.scroll>snap.height && ['scroll','auto'].includes(snap.overflow))
    assert.ok(snap.top>=-1 && snap.bottom<=snap.view+1)
    assert.ok(await evaluate('rows().every(r=>r.offsetHeight>=39)'))
    if(mode==='fallback')assert.ok(await evaluate('popup().hasAttribute("data-glass-off")'))
  }
  await wait('window.trigger && trigger()')
  if(touch)await evaluate('document.documentElement.classList.add("dark");state.quick=true')
  await open()
  if(touch){
    await tap('rows()[1]')
    await sleep(220)
    assert.ok(await evaluate('state.events.length===0 && !!popup()'))
    const [x,y]=await evaluate('(()=>{const r=list.getBoundingClientRect();return [r.x+r.width/2,r.bottom-35]})()')
    await tab.touch('touchStart',x,y)
    for(let i=1;i<=9;i++){await tab.touch('touchMove',x,y-i*17);await sleep(18)}
    await tab.touch('touchEnd')
    await wait('list.scrollTop>50')
    await sleep(800)
    await evaluate('list.scrollTop=list.scrollHeight')
    await sleep(200)
    await tap('rows().at(-1)')
  }else{
    await key('ArrowDown',40)
    await wait('active()===3')
    await evaluate('state.entries[2].label="Edited"')
    await wait('rows()[2].textContent==="Edited" && active()===3')
    await key('End',35)
    await wait('active()===80 && list.scrollTop>100')
    await key('Enter',13)
  }
  await wait('!popup() && state.events.join()==="80" && formValue()==="80" && trigger().textContent.includes("City 80")')
  await sleep(650)
  await evaluate('document.querySelector("form").reset()')
  await wait('formValue()==="1" && trigger().textContent.includes("City 1")')
  await evaluate('state.events=[];state.menu=true')
  await wait('trigger().getAttribute("aria-haspopup")==="menu"')
  await open()
  assert.ok(await evaluate('rows()[3].hasAttribute("data-destructive")'))
  if(touch){
    await evaluate('list.scrollTop=list.scrollHeight')
    await sleep(200)
    await tap('rows().at(-1)')
  }else{
    await key('z',90)
    await wait('active()===11')
    await key('End',35)
    await wait('active()===80 && list.scrollTop>100')
    await key('Enter',13)
  }
  await wait('!popup() && state.events.join()==="80"')
  await sleep(650)
  if(mode==='keys'){
    await open()
    await evaluate('window.savedEntries=state.entries;state.entries=state.entries.slice(0,5)')
    await wait('rows().length===5 && list.hasAttribute("data-glass-fits") && getComputedStyle(list).overflowY==="visible"')
    await evaluate('state.entries=savedEntries')
    await wait('rows().length===80 && getComputedStyle(list).overflowY==="auto" && list.scrollHeight>list.clientHeight')
    await key('End',35)
    await wait('active()===80 && list.scrollTop>100')
    await key('Escape',27)
    await wait('!popup()')
    await sleep(650)
    console.log('80 to 5 to 80, keyboard and overflow OK')
  }
  await evaluate('state.dropdown=true;state.events=[]')
  await sleep(120)
  await open()
  await key('Escape',27)
  await wait('!popup() && state.events.length===0')
  assert.deepEqual(errors,[])
  console.log(mode,'OK')
  await tab.close()
 }
 writeFileSync(new URL('interactions.json',import.meta.url),JSON.stringify(evidence,null,2)+'\n')
}finally{await browser?.close();await server?.close();rmSync(out,{recursive:true,force:true})}
