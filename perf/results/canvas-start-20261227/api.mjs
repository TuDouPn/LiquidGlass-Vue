// Exercise the built package, SSR hydration and the no-WebGL path.
import {createSSRApp,h} from 'vue'
import {renderToString} from 'vue/server-renderer'
import {GlassSlider} from '../../../dist-lib/liquidglass-vue.js'
import {launch,openTab,DESKTOP,PHONE,sleep} from '../../lib/cdp.mjs'
import {build,preview} from 'vite'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'

const folder=resolve(process.argv[2])
mkdirSync(folder,{recursive:true})
const initial={value:40,label:'Volume',size:'md',disabled:false,theme:'light',color:'#129aec',width:300,accept:true}
function render(s){
  return h('form',{style:{width:s.width+'px'}},[
    h(GlassSlider,{label:s.label,disabled:s.disabled,name:'volume',theme:s.theme,size:s.size,color:s.color,
      modelValue:s.value,'onUpdate:modelValue':x=>{if(s.accept)s.value=x}},
      {'start-icon':()=>h('i','L'),'end-icon':()=>h('i','R')})
  ])
}
const ssr=await renderToString(createSSRApp({render:()=>render(initial)}))
assert.ok(ssr.includes('type="range"')&&ssr.includes('Volume'))
writeFileSync(join(folder,'index.html'),`<!doctype html><html><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,">
<div id="app">${ssr}</div><script type="module">
import {createSSRApp,h,reactive} from 'vue'
import {GlassSlider} from 'test-library'
import 'test-styles'
const state=window.state=reactive(${JSON.stringify(initial)})
${render.toString()}
createSSRApp({render:()=>render(state)}).mount('#app')
window.rail=()=>document.querySelector('[data-slot=slider-track]')
window.range=()=>document.querySelector('[role=slider]')
window.canvas=()=>rail().querySelector('canvas')
window.placeholder=()=>rail().querySelector(':scope>span[aria-hidden=true]')
window.formValue=()=>new FormData(document.querySelector('form')).get('volume')
window.sized=()=>canvas().width>0 && canvas().width===Math.round(parseFloat(canvas().style.width)*Math.min(devicePixelRatio,2))
</script></html>`)
const config={root:folder,configFile:false,publicDir:false,logLevel:'error',resolve:{alias:{
  'test-library':resolve('dist-lib/liquidglass-vue.js').replaceAll('\\','/'),
  'test-styles':resolve('dist-lib/liquidglass-vue.css').replaceAll('\\','/'),
}}}
await build(config)
const server=await preview({...config,preview:{host:'127.0.0.1',port:0}})
try{
 for(const mode of ['desktop','touch','fallback']){
   const browser=await launch()
   console.log(mode,'starting')
   const fallback=mode==='fallback',errors=[]
   const tab=await openTab(browser,{phone:mode==='desktop'?DESKTOP:{...PHONE,dpr:2},inject:fallback?[
    'const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...args){return k==="webgl2"?null:orig.call(this,k,...args)}'
   ]:[]})
   const {evaluate,waitFor,on,send,touch}=tab
   on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.exception?.description??e.exceptionDetails.text))
   on('Runtime.consoleAPICalled',e=>{if(['error','warning'].includes(e.type))errors.push(e.args.map(a=>a.value??a.description))})
   try{
     await tab.goto(server.resolvedUrls.local[0])
     console.log(mode,'loaded')
     await waitFor('window.sized&&rail()&&range()&&formValue()==="40"',8000)
     if(!fallback)await waitFor('sized()&&!placeholder()',15000)
     else await waitFor('!!placeholder()')
     assert.ok(await evaluate('document.querySelector("label").control===range()&&document.querySelectorAll("form i").length===2'))
     await evaluate('state.width=255;state.theme="dark";state.size="lg";state.label="音量";state.value=25')
     await waitFor('range().value==="25"&&formValue()==="25"&&rail().offsetWidth<255 && document.querySelector("label").textContent==="音量"')
     if(fallback)await waitFor('placeholder().firstElementChild.firstElementChild.style.width==="25%"')
     else await waitFor('sized()&&Math.abs(parseFloat(canvas().style.width)-rail().offsetWidth-90)<0.01')
     const key=async(key,code)=>{
       await evaluate('range().focus()')
       for(const type of ['rawKeyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:code})
     }
     await key('End',35)
     await waitFor('state.value===100 && range().value==="100" && formValue()==="100"')
     await evaluate('state.accept=false')
     await key('Home',36)
     await sleep(200)
     assert.ok(await evaluate('state.value===100&&range().value==="100"'))
     await evaluate('state.accept=true;state.disabled=true')
     await waitFor('range().disabled && rail().hasAttribute("data-disabled")&&formValue()===null')
     await evaluate('state.disabled=false;state.value=25;state.label=""')
     await waitFor('!range().disabled&&!rail().hasAttribute("data-disabled") && formValue()==="25"')
     if(mode!=='desktop'){
       // The thumb was just at 100. A touch on the moving lens would
       // begin a relative drag rather than jump to the tapped value.
       await sleep(1100)
       const [x,y]=await evaluate('(()=>{const b=rail().getBoundingClientRect();return [b.left+b.width*.78,b.top+b.height/2]})()')
       console.log(mode,'tap',x,y)
       await touch('touchStart',x,y);await sleep(60);await touch('touchEnd')
       await waitFor('state.value>70 && formValue()===String(state.value)',3500)
       if(fallback)await waitFor('placeholder().firstElementChild.firstElementChild.style.width===state.value+"%"',3500)
     }
     assert.deepEqual(errors,[])
     console.log(mode,'SSR, labels, icons, reactive size, disabled, form, keyboard and controlled refusal OK')
   }catch(e){
     console.log(mode,errors,await evaluate('window.range&&({range:range()?.outerHTML,rail:rail()?.outerHTML.slice(0,300),state:window.state})'))
     throw e
   }finally{await browser.close()}
 }
}finally{await server.close()}
