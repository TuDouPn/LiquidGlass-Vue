import {launch,openTab,PHONE,sleep,trace} from '../../lib/cdp.mjs'
import {PROBE,measuresOf} from '../../kit/measure.mjs'
import {perform} from '../../kit/pages.mjs'
import {compare} from '../../kit/stats.mjs'
import {writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'

const [folder,...names]=process.argv.slice(2)
const pilot=names.includes('--pilot')
const hold=names.includes('--hold')
const rounds=pilot?1:4
const urls={a:'http://127.0.0.1:5221',b:'http://127.0.0.1:5222'}
export function observe(){
  const menu=location.pathname.includes('menu'), selector=menu?'[role=menuitem]':'[role=option]'
  const times=window.times={}
  const now=()=>performance.now()-times.start
  let trigger,panel,first,list
  document.addEventListener('pointerdown',e=>{
    if(!times.start){times.start=e.timeStamp;trigger=e.target.closest('button')}
    else times.second=now()
  },true)
  document.addEventListener('click',()=>{if(!times.click)times.click=now()})
  const draw=CanvasRenderingContext2D.prototype.drawImage
  CanvasRenderingContext2D.prototype.drawImage=function(...args){
    const result=draw.apply(this,args)
    if(panel&&this.canvas.parentNode===panel&&!times.glass)times.glass=now()
    return result
  }
  const find=new MutationObserver(()=>{
    if(!times.start)return
    panel=document.querySelector('[data-glass-popup][data-open]')
    if(!panel||panel.hidden)return
    first=panel.querySelector(selector)
    if(!first)return
    times.dom=now()
    times.count=panel.querySelectorAll(selector).length
    list=panel.querySelector(menu?'[data-glass-list]':'[role=listbox]')??panel
    find.disconnect()
    const observeFrame=()=>{
      if(!first.isConnected||times.second)return
      if(panel.hasAttribute('data-glass-arriving'))times.locked=true
      if(!times.text && first.checkVisibility({opacityProperty:true,visibilityProperty:true}))times.text=now()
      if(times.text&&!panel.hasAttribute('data-glass-arriving') && getComputedStyle(list).overflowY!=='hidden'){
        times.unlock=now()
        times.extent=list.scrollHeight-list.clientHeight
        return
      }
      requestAnimationFrame(observeFrame)
    }
    requestAnimationFrame(observeFrame)
  })
  find.observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-open','hidden']})
}
async function sample(slug,side,round){
 const browser=await launch({flags:['--disable-extensions']})
 const log=[]
 try{
  const gpu=(await browser.send('SystemInfo.getInfo')).gpu.auxAttributes.glRenderer
  assert.ok(gpu&&!/SwiftShader|llvmpipe|basic render/i.test(gpu))
  const tab=await openTab(browser,{phone:{...PHONE,dpr:2,cpu:6},inject:[PROBE,'('+observe+')()']})
  const {send,on,evaluate,waitFor}=tab
  on('Runtime.exceptionThrown',e=>log.push(e.exceptionDetails.exception?.description??e.exceptionDetails.text))
  on('Runtime.consoleAPICalled',e=>{if(['error','warning'].includes(e.type))log.push(e.args.map(a=>a.value??a.description))})
  await send('Log.enable')
  on('Log.entryAdded',e=>{if(['error','warning'].includes(e.entry.level))log.push(e.entry.text)})
  await tab.throttle(6)
  await tab.goto(urls[side]+'/components/'+slug)
  await waitFor('__kit.first.glass>0',20000)
  await sleep(500)
  await evaluate('__kit.open("idle")')
  await sleep(650)
  const action=async()=>{
    await evaluate('__kit.open("motion",true)')
    await sleep(200)
    await perform(tab,{steps:[['tap',{sel:'button'}],['wait',hold?3600:1400]]})
    try{await waitFor('times.unlock>0',5000)}catch(e){console.log(await evaluate('({times,html:document.querySelector("[data-glass-popup]")?.outerHTML.slice(0,850)})'));throw e}
    if(hold)await waitFor('times.glass>0',15000)
    await perform(tab,{steps:[['tap',{sel:slug.startsWith('menu')?'[role=menuitem]':'[role=option]',nth:1,page:true}]]})
    await sleep(1300)
    await evaluate('__kit.close()')
  }
  if(pilot){
    const {events}=await trace(tab,action)
    writeFileSync(join(folder,slug+'-trace.json.gz'),gzipSync(JSON.stringify(events)))
  }else await action()
  const errors=await evaluate('__kit.glErrors()')
  const dump=await evaluate('__kit.dump()')
  const extra=await evaluate(`({times,actions,viewport:[innerWidth,innerHeight,devicePixelRatio],open:!!document.querySelector('[data-glass-popup][data-open]'),value:document.querySelector('main button').textContent.trim(),focus:document.activeElement===document.querySelector('main button')})`)
  const row={page:slug,side,round,gpu,url:urls[side],dpr:2,cpu:6,hold,log,errors,dump,extra}
  const m=measuresOf(row)
  for(const key of ['dom','click','text','unlock','glass'])if(extra.times[key])m['open.'+key]=extra.times[key]
  const frames=dump.wins.find(w=>w.name==='motion').frames.filter(f=>f.ts+f.gap>=extra.times.start&&f.ts<extra.times.start+extra.times.second)
  if(hold){
    const early=frames.filter(f=>f.ts<extra.times.start+1500)
    m['open.earlyCopies']=early.reduce((sum,f)=>sum+(f.n['g2d.drawImageGL']??0),0)
    m['open.earlyMax']=Math.max(...early.map(f=>f.gap))
    m['open.earlyOver50']=early.filter(f=>f.gap>50).length
  }
  m['open.maxGap']=Math.max(...frames.map(f=>f.gap))
  m['open.over50']=frames.filter(f=>f.gap>50).length
  m['open.rafMs']=frames.reduce((a,f)=>a+f.script,0)
  const ok=!dump.hidden&&dump.contexts.some(c=>c.state==='live')&&!dump.contexts.some(c=>c.state==='lost')&&
    !log.length&&!errors.length&&extra.viewport.join()==='393,780,2'&&extra.actions.join()==='2'&&!extra.open&&
    extra.times.count===Number(slug.match(/\d+/)[0])&&extra.times.extent>0&&extra.times.unlock>0&&
    (slug.startsWith('menu')||extra.value.includes('City 2'))
  writeFileSync(join(folder,slug+'-'+round+side+'.json.gz'),gzipSync(JSON.stringify({...row,ok,measures:m})))
  console.log(slug,round,side,ok?'OK':'BAD',JSON.stringify(extra),m['open.maxGap'],m['input.eventMax'],log,errors)
  assert.ok(ok)
  return m
 }finally{await browser.close()}
}
if(process.argv[1]?.endsWith('bench.mjs'))mkdirSync(folder,{recursive:true})
if(process.argv[1]?.endsWith('bench.mjs'))for(const slug of names.filter(n=>!n.startsWith('--'))){
 const sets={a:[],b:[]}
 for(let n=0;n<rounds;n++)for(const side of pilot?'a':n%2?'ba':'ab')sets[side].push(await sample(slug,side,n))
 if(!pilot)writeFileSync(join(folder,slug+'.json'),JSON.stringify(compare(sets.a,sets.b),null,2)+'\n')
}
