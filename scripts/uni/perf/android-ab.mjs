// Common Android input and display clock for the App-Vue and Vapor Roam fixtures.
// No WebView-specific timings or frame counters in the cross-runtime comparison.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { setTimeout as wait } from 'node:timers/promises'
import { appendFileSync, existsSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { withBench } from './webview.mjs'
import { quantile, round } from '../../../perf/kit/stats.mjs'

const [file, order = 'ABBAABBA', mode = 'core'] = process.argv.slice(2)
assert(file && !existsSync(file) && /^[AB]+$/.test(order), 'Expected a new JSONL file and optional AB order')
const exec = promisify(execFile)
const serial = process.env.ANDROID_SERIAL
assert(serial, 'Set ANDROID_SERIAL to the test phone')
const adb = async (...args) => (await exec('adb',['-s',serial,...args],{windowsHide:true, timeout:15000})).stdout.trim()
const shell = cmd => adb('shell',cmd)
const packages = { A:'io.dcloud.HBuilder', B:'io.dcloud.uniappx' }
const activities = { A:'io.dcloud.PandoraEntryActivity', B:'io.dcloud.uniappxv.UniAppActivity' }
const focus = (app) => 'dumpsys window | grep mCurrentFocus | grep -F "' + packages[app] + '/' + activities[app] + '" >/dev/null || exit 7'
const save = data => appendFileSync(file,JSON.stringify(data)+'\n')
const log = async () => (await shell('logcat -d -v epoch --pid=$(pidof io.dcloud.uniappx) -s LGRoam:I | tail -n 120'))
  .split(/\r?\n/).map(line=>line.trim()).join('\n')
const memory = async pkg => {
  const mem = await shell('dumpsys meminfo '+pkg)
  return { pssMiB: round(Number(mem.match(/TOTAL PSS:\s+(\d+)/)[1])/1024),
    graphicsMiB: round(Number(mem.match(/Graphics:\s+(\d+)/)[1])/1024) }
}
const duration = 800

// Sample the input dispatcher's UP age between two device elapsed-time readings,
// then subtract suspend time to match SurfaceFlinger's CLOCK_MONOTONIC timestamps.
// A tap's DOWN and UP coincide. For a swipe use the requested duration if the
// 10-event Android input history has already evicted DOWN. Never clear global stats.
async function measure(app, layer, cmd) {
  if (cmd.startsWith('text ')) {
    await shellInput(app,cmd)
    await wait(400)
    return null
  }
  const drag = cmd.startsWith('swipe') ? Number(cmd.split(' ').at(-1)) : 0
  const output = await shell([
    focus(app), 'input '+cmd, 'sleep '+((duration+14-drag)/1000),
    'cat /proc/uptime','dumpsys input | grep MotionEvent | tail -n 10','cat /proc/uptime',
    'dumpsys gfxinfo '+packages[app]+' 2>/dev/null | head -n 2',
    'dumpsys SurfaceFlinger --latency '+layer,
  ].join('; '))
  const lines = output.split(/\r?\n/)
  let bounds = lines.filter(l=>/^\d+\.\d+ /.test(l)).map(l=>Number.parseFloat(l)*1000)
  let up = [...output.matchAll(/MotionEvent\(action=UP\), age=(\d+)ms/g)].at(-1)
  const [,uptime,elapsed] = output.match(/Uptime: (\d+) Realtime: (\d+)/) || []
  const at = lines.indexOf(layer)
  assert(at>0 && bounds.length===2 && up && elapsed,'Missing clock or surface')
  let clockSpan = round(bounds[1]-bounds[0])
  const initialAge = Number(up[1])+drag
  for (let attempt=0;clockSpan>60 && attempt<4;attempt++) {
    // A slow dump can be re-sampled against the same UP without sending another touch.
    const retry = await shell("cat /proc/uptime; dumpsys input | grep MotionEvent | tail -n 2; cat /proc/uptime")
    const edges = retry.split(/\r?\n/).filter(l=>/^\d+\.\d+ /.test(l)).map(l=>Number.parseFloat(l)*1000)
    const match = [...retry.matchAll(/MotionEvent\(action=UP\), age=(\d+)ms/g)].at(-1)
    assert(match && edges.length===2 && Number(match[1])>=Number(up[1]))
    assert(edges[0]-match[1] <= bounds[1]-up[1]+10 && edges[1]-match[1] >= bounds[0]-up[1]-10, "Touch changed during re-read")
    bounds = edges
    up = match
    clockSpan = round(edges[1]-edges[0])
  }
  const start = (bounds[0]+bounds[1])/2 + 5 - (elapsed-uptime) - Number(up[1]) - drag
  const hz = Math.round(1e9/Number(lines[at-1]))
  const all = [...new Set(lines.slice(at+1).map(s=>Number(s.split(/\s+/)[1])).filter(t=>t>0 && t<Number.MAX_SAFE_INTEGER))].sort((a,b)=>a-b)
  const frames = all.map(t=>round(t/1e6-start,2)).filter(t=>t>=0 && t<duration)
  const gaps = frames.slice(1).map((v,i)=>v-frames[i])
  assert(clockSpan<=60 && hz && all[0]/1e6<=start && initialAge>=duration-30 && initialAge<1050,'Clock drift, stale input or truncated ring: '+[clockSpan,hz,all[0]/1e6-start,Number(up[1])+drag])
  return { hz, clockSpan, ms:duration, frames, fps:frames.length*1000/duration,
    gap:gaps.length ? round(Math.max(...gaps)) : null,
    p95:gaps.length ? round(quantile(gaps,0.95)) : null, over50:gaps.filter(t=>t>50).length }
}

const tabQuery = "document.querySelector('.panels>section:not([inert])')?.dataset.page"
const appInfo = {A:'io.dcloud.PandoraEntry',B:activities.B}
const shellInput = (app,cmd) => shell(focus(app)+'; input '+cmd)
async function runSuite(app, num, client) {
  const pkg = packages[app], vapor = app === 'B'
  const run = client?.run
  const activity = pkg+'/'+activities[app]
  const layers = (await shell('dumpsys SurfaceFlinger --list')).split(/\r?\n/).filter(l=>l.startsWith(activity+'#'))
  assert.equal(layers.length,1)
  const layer = layers[0]
  const act = cmd => shellInput(app,cmd)
  const read = async expr => run('!document.hidden && ('+expr+')')
  if (vapor) {
    // Only the in-memory Vapor test fixture can be reset by these gestures.
    assert.match(await log(), /Ready=Roam|Tabs=|ButtonGroup=/)
    await act('swipe 924 530 924 1990 320')
    await wait(600)
    await act('tap 985 192')
    await wait(500)
    assert.match((await log()).split('\n').at(-1),/Menu=main/)
    await act('tap 760 709')
    await wait(450)
    await act('tap 746 1298')
  } else {
    await run("GlassRoam.show('Roam')")
    await wait(1000)
    assert.equal(await read(tabQuery),'route')
  }
  await wait(1100)
  let cursor = vapor ? (await log()).split('\n').at(-1) : ''
  async function step(name,cmd,query,marker,target='',delay=0) {
    const p = name==='warm' ? await act(cmd).then(()=>null) : await measure(app,layer,cmd)
    if (!p || delay) await wait(delay || 940)
    let outcome
    if (vapor) {
      const messages = (await log()).split('\n')
      assert(messages.includes(cursor),'Lost the action marker')
      const recent = messages.slice(messages.lastIndexOf(cursor)+1)
      cursor = messages.at(-1)
      outcome = marker ? (recent.find(m=>marker.test(m))?.split('LGRoam').at(-1)?.replace(/^\s*:\s*/,'').trim() || false) : true
    } else outcome = await read(query)
    const ok = !!outcome && (!p || p.frames.length >= 2)
    if (name !== 'warm') {
      save({app,num,name,target,cmd,ok,outcome,p})
      console.log(app,num,name,target,ok?'ok':'FAILED',p?.fps ?? "-",p?.gap ?? "-",JSON.stringify(outcome))
    }
    assert(ok, 'Unexpected outcome '+[app,name,target,cmd,cursor])
  }
  async function tab(index,warm=false) {
    const target=['route','pack','plan'][index]
    await step(warm?'warm':'Tabs','tap '+[286,539,795][index]+' 367',tabQuery+"==='"+target+"'",new RegExp('Tabs='+target+'$'),target)
  }
  async function carousel() {
    await step('Carousel','tap 997 785',`document.querySelector('.glass-carousel-item[data-active]')?.getAttribute('aria-label')==='大理' && document.querySelector('[data-page=route] .sr-only')?.textContent.includes('云南')`,/Carousel=dali Badge=云南/)
    await step('Carousel','tap 81 785',`document.querySelector('.glass-carousel-item[data-active]')?.getAttribute('aria-label')==='泸沽湖'`,/Carousel=lake/)
  }
  for (const i of [1,2,0]) await tab(i,true)
  const before = await memory(pkg)
  if (mode==='sweep') await waveProbe({app,num,act,tab,run})
  else if (mode==='gestures') await gestures({app,num,act})
  else if (mode==='coverage') await (vapor ? coverage : classic)({step,act,tab,vapor,run,app})
  else if (mode==='carousel') {
    for (let i=0;i<4;i++) await carousel()
  } else if (mode==='tabs') {
    for (const i of [1,2,0,1,2,0,1,2,0]) await tab(i)
  } else if (mode==='scroll') {
    await tab(2,true)
    for (let i=0;i<4;i++) {
      await step('Scroll','swipe 920 1990 920 530 350','scrollY>240',null,'bottom')
      await step('Scroll','swipe 920 530 920 1990 350','scrollY<2',null,'top')
    }
    await tab(0,true)
  } else {
    for (const i of [1,2,0,1,2,0,1,2,0]) await tab(i)
    await carousel()
    await tab(1,true)
    await step('Checkbox','tap 99 '+(vapor?1811:1822),`document.querySelector('[role=checkbox]').getAttribute('aria-checked')==='false'`,/Checkbox=0/)
    await tab(2,true)
    await step('ButtonGroup','tap 943 1398',`document.querySelector('.people').textContent.includes('3') && document.querySelectorAll('.ticket b')[1].textContent.includes('3') && document.querySelector('.ticket .sr-only').textContent.replace(/\\D/g,'')==='2400'`,/ButtonGroup=3 Card=3 Counter=2400/)
    await step('Scroll','swipe 920 1990 920 530 350','scrollY>240',null,'bottom')
    const y = vapor ? 1608 : 1626
    await step('Slider','swipe 306 '+y+' 843 '+y+' 215',`document.querySelector('input[role=slider]').valueAsNumber>=2300`,/Slider=2[3456]00/)
    await step('Switch','tap 149 1724',`document.querySelector('[role=switch]').getAttribute('aria-checked')==='true'`,/Switch=true/)
    await step('Scroll','swipe 920 530 920 1990 350','scrollY<2',null,'top')
    await tab(0,true)
    if (mode==='with-list') {
      const row=vapor ? 1748 : await run("Math.round((document.querySelector('.glass-swipe-card').getBoundingClientRect().top+34)*devicePixelRatio)")
      assert(row>1540 && row<1900)
      const opened="!!document.querySelector('.glass-swipe-row[data-open]')"
      for(let i=0;i<2;i++) {
        await step('SwipeOpen','swipe 618 '+row+' 252 '+row+' 200',opened,/SwipeList=0/)
        await step('SwipeClose','swipe 320 '+row+' 690 '+row+' 220','!('+opened+')',/SwipeList=null/)
      }
    }
  }
  await wait(500)
  const after = await memory(pkg)
  const temp = Number((await shell('dumpsys battery | grep temperature')).split(':').at(-1))/10
  save({app,num,name:'Memory',before,after,temp})
  console.log('PSS MiB',app,num,before.pssMiB,after.pssMiB,temp)
}
assert.match(await shell('wm size'),/1080x2400/)
assert.match(await shell('wm density'),/352/)
assert(['core','with-list','sweep','coverage','gestures','tabs','scroll','carousel'].includes(mode))
const counts={A:0,B:0}
for (const app of order) {
  const pkg = packages[app]
  await shell('am start -W -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -f 0x10200000 -n '+pkg+'/'+appInfo[app])
  await wait(1800)
  await shell(focus(app))
  const roundNo = ++counts[app]
  if (app==='A') {
    const pid = await shell('pidof '+pkg)
    const port = await adb('forward','tcp:0','localabstract:webview_devtools_remote_'+pid)
    try { await withBench(port,client=>runSuite(app,roundNo,client)) }
    finally { await adb('forward','--remove','tcp:'+port) }
  } else await runSuite(app,roundNo)
}

// Extra outcome checks for the native page, mirroring the App-Vue cases in
// roam.mjs. This pass is not mixed with the paired continuous-session runs.
async function coverage({step,act,tab,vapor,app}) {
  assert(vapor, 'App-Vue coverage uses roam.mjs')
  const touch = (name,cmd,marker,delay=0) => step(name,cmd,null,marker,'',delay)
  const setup = async (cmd,ms=550) => { await act(cmd); await wait(ms) }
  const text = async (name,y) => {
    await setup('tap 320 '+y,750)
    await touch(name,'text 1',new RegExp(name+'=1'))
    await setup('keyevent KEYCODE_DEL',150)
    if ((await shell('dumpsys input_method')).includes('mInputShown=true')) await setup('keyevent BACK',700)
    await setup('tap 110 210',450)
  }
  await touch('Menu','tap 982 192',/Menu=main/)
  await touch('Dialog','tap 760 610',/Dialog=true/)
  await setup('tap 540 1350')
  await touch('Carousel','tap 995 786',/Carousel=dali Badge=云南/)
  await text('Search',1490)
  await touch('SwipeList','swipe 618 1748 252 1748 200',/SwipeList=0/)
  await touch('Toaster','tap 896 1748',/Toaster=true/)
  await wait(3650)
  await touch('Popover','tap 168 2242',/Popover=true/)
  await setup('tap 168 2242')
  await touch('Button','tap 894 2242',/Tabs=plan/)
  await tab(1)
  await touch('DropdownMenu','tap 899 1388',/DropdownMenu=true/)
  await setup('tap 899 1388')
  await text('Input',1598)
  await touch('Checkbox','tap 100 1810',/Checkbox=0/)
  await setup('tap 100 1810')
  await touch('SlideToConfirm','swipe 141 2230 956 2230 205',/SlideToConfirm=true/)
  await tab(2)
  await touch('ButtonGroup','tap 943 1394',/ButtonGroup=3 Card=3 Counter=2400/)
  await touch('DateReel','swipe 700 1760 700 1595 200',/DateReel=\d{4}-\d\d-\d\d/,2450)
  await setup('swipe 920 1990 920 530 350',900)
  await touch('Select','tap 310 1412',/Select=true/)
  await setup('tap 232 1655')
  assert.match(await log(),/Method=bike/)
  await touch('Slider','swipe 306 1608 843 1608 215',/Slider=2[3456]00/)
  await touch('Switch','tap 149 1724',/Switch=true/)
  await touch('Accordion','tap 463 2007',/Accordion=1/)
  await setup('tap 463 2007')
  await touch('ActionButton','tap 479 1854',/ActionButton=success/)
  await wait(4700)
  const end=(await log()).split('ActionButton=success').at(-1)
  assert.equal(end.match(/Tabs=route/g)?.length,1)
  assert.match(end,/Sweep=finish frames=[1-9]\d+/)
  console.log('Sweep',end.match(/Sweep=finish frames=\d+/)[0])
  await setup('swipe 920 530 920 1990 350',850)
}

// App-Vue runs the same route in the same order as coverage(). Query its
// benchmark DOM only for geometry and outcomes. All input goes through ADB.
async function classic({step,act,tab,run}) {
  const point = async (selector,index=0,match='',fraction=0.5) => {
    const rect = await run(`(() => {
      const found=[...document.querySelectorAll(${JSON.stringify(selector)})].filter(el=>el.textContent.includes(${JSON.stringify(match)}) && el.getBoundingClientRect().height)
      const el=found[${index}]
      if(!el) return null
      const r=el.getBoundingClientRect()
      const k=devicePixelRatio
      return [Math.round((r.x+${fraction}*r.width)*k),Math.round((r.top+r.height/2)*k)]
    })()`)
    assert(rect && rect[0]>0 && rect[0]<1080 && rect[1]>50 && rect[1]<2350,'App-Vue target outside screen '+[selector,rect])
    return rect
  }
  const tap=async (...args)=>'tap '+(await point(...args)).join(' ')
  const setup=async (cmd,delay=570)=>{ await act(cmd); await wait(delay) }
  const tapOnly=async (name,selector,query,match='')=>step(name,await tap(selector,0,match),query)
  const enter=async (name,selector)=>{
    await setup(await tap(selector),750)
    await step(name,'text 1',`document.querySelector('${selector}').value==='1'`)
    await setup('keyevent KEYCODE_DEL',180)
    if ((await shell('dumpsys input_method')).includes('mInputShown=true')) await setup('keyevent BACK',750)
    await setup('tap 110 200',500)
    await run('scrollTo(0,0)')
    await wait(300)
  }
  await tapOnly('Menu','header [data-slot=menu-trigger]',"!!document.querySelector('[role=menu]')")
  await tapOnly('Dialog','[role=menuitem]',"!!document.querySelector('[role=dialog]')",'关于漫游')
  await setup(await tap('[role=dialog] button',0,'知道了'),830)
  await tapOnly('Carousel','.glass-carousel-arrow.is-next',`document.querySelector('.glass-carousel-item[data-active]')?.getAttribute('aria-label')==='大理' && document.querySelector('[data-page=route] .sr-only')?.textContent.includes('云南')`)
  await enter('Search','.searchbox input')
  const [,row]=await point('.glass-swipe-card')
  await step('SwipeList','swipe 618 '+row+' 252 '+row+' 200',"!!document.querySelector('.glass-swipe-row[data-open]')")
  await tapOnly('Toaster','.glass-swipe-action',"!!document.querySelector('[data-slot=toast]')")
  const dismissToast=async ()=>{
    const close='[aria-label="关闭通知"]'
    if (await run(`!!document.querySelector('${close}')`)) await setup(await tap(close),750)
  }
  await dismissToast()
  await tapOnly('Popover','[data-slot=popover-trigger]',"document.querySelector('[data-slot=popover-trigger]').getAttribute('aria-expanded')==='true'")
  await setup('tap 85 201',950)
  assert.equal(await run("document.querySelector('[data-slot=popover-trigger]').getAttribute('aria-expanded')"),'false')
  // WebView 99 can restore an obsolete inert attribute when closing a
  // popover. Use a fresh fixture here just as the original roam.mjs does.
  await run("GlassRoam.show('Roam')")
  await wait(1250)
  await tapOnly('Button','[data-page=route] .cta',tabQuery+"==='plan'")
  await tab(1)
  await tapOnly('DropdownMenu','[data-page=pack] [data-slot=menu-trigger]',"!!document.querySelector('[role=menu]')")
  await setup('tap 110 205',850)
  await enter('Input','input[data-slot=input]')
  await tapOnly('Checkbox','[role=checkbox]',`document.querySelector('[role=checkbox]').getAttribute('aria-checked')==='false'`)
  await setup(await tap('[role=checkbox]'))
  const [,y]=await point('[data-page=pack] [role=slider]')
  await step('SlideToConfirm','swipe 129 '+y+' 956 '+y+' 205',"document.querySelector('[data-page=pack] [role=slider]').dataset.state==='success'")
  await dismissToast()
  await tab(2)
  await tapOnly('ButtonGroup','[aria-label="增加人数"]',`document.querySelector('.people').textContent.includes('3') && document.querySelectorAll('.ticket b')[1].textContent.includes('3') && document.querySelector('.ticket .sr-only').textContent.replace(/\\D/g,'')==='2400'`)
  await run("window.initialDate=document.querySelector('.ticket b').textContent")
  const [dx,dy]=await point('[role=spinbutton]',2)
  await step('DateReel',`swipe ${dx} ${dy} ${dx} ${dy-165} 200`,"document.querySelector('.ticket b').textContent!==window.initialDate",null,'',2450)
  await setup('swipe 920 1990 920 530 350',900)
  await tapOnly('Select','[data-slot=select-trigger]',"document.querySelector('[data-slot=select-trigger]').getAttribute('aria-expanded')==='true'")
  await setup(await tap('[role=option]',0,'骑行'))
  await step('Slider','swipe 306 1626 843 1626 215',"document.querySelector('input[role=slider]').valueAsNumber>=2300")
  await step('Switch','tap 149 1724',"document.querySelector('[role=switch]').getAttribute('aria-checked')==='true'")
  await tapOnly('Accordion','[data-slot=accordion-trigger]',"document.querySelector('[data-slot=accordion-trigger]').getAttribute('aria-expanded')==='true'")
  await setup(await tap('[data-slot=accordion-trigger]'),840)
  await tapOnly('ActionButton','[data-page=plan] button[aria-busy]',"document.querySelector('[data-page=plan] button[aria-busy]').dataset.state!=='idle'")
  await wait(4700)
  assert.equal(await run(tabQuery),'route')
  await setup('swipe 920 530 920 1990 350',850)
}
// Extra paths for the Vapor prototype. Keep these deterministic checks out of
// the timing medians. No keyboard data or screenshots are written to the log.
async function gestures({app,num,act}) {
  assert.equal(app,'B')
  async function probe(label,cmd,expect,reject,ms=580) {
    const before=(await log()).split('\n').at(-1)
    await act(cmd)
    await wait(ms)
    const messages=(await log()).split('\n')
    assert(messages.includes(before),'Lost the gesture marker')
    const records=messages.slice(messages.lastIndexOf(before)+1).map(v=>v.split('LGRoam').at(-1).replace(/^\s*:\s*/,'').trim())
    const status=records.join(' ')
    const ok=(!expect || expect.test(status)) && (!reject || !reject.test(status))
    save({app,num,name:label,cmd,records,ok})
    console.log(label,ok?'ok':'FAILED',status)
    assert(ok,label)
  }
  await probe('Submenu trigger','tap 985 192',/Menu=main/)
  await probe('Submenu','tap 760 529',/Menu=order/)
  await probe('Back to parent','keyevent BACK',/Menu=main/)
  await probe('Dismiss menu','keyevent BACK',/Menu=$/)
  await probe('Swipe open','swipe 622 1747 243 1747 220',/SwipeList=0/)
  await probe('Swipe close','swipe 320 1747 690 1747 220',/SwipeList=null/)
  await probe('Open trip popover','tap 168 2242',/Popover=true/)
  await probe('Select cycling','tap 190 1996',/Method=bike/)
  await probe('Plan after popover','tap 892 2242',/Tabs=plan/)
  await probe('Drag across tabs','swipe 801 367 544 367 280',/Tabs=pack/,/Tabs=route/)
  await probe('Batch','tap 899 1388',/DropdownMenu=true/)
  await probe('Uncheck all','tap 801 1630',/Checkbox=0/)
  await probe('Disabled slide','swipe 140 2230 967 2230 260',null,/SlideToConfirm=true/)
  await probe('Enable','tap 100 1810',/Checkbox=1/)
  await probe('Short drag','swipe 141 2230 398 2230 360',null,/SlideToConfirm=true/)
  await probe('Slow half drag','swipe 141 2230 683 2230 810',null,/SlideToConfirm=true/)
  await probe('Flick','swipe 141 2230 683 2230 180',/SlideToConfirm=true/,null,950)
  await probe('Plan tab','tap 795 367',/Tabs=plan/)
  await probe('Bottom','swipe 920 1990 920 530 350',null,null,950)
  await probe('First disclosure','tap 463 2007',/Accordion=1/)
  await probe('Close disclosure','tap 463 2007',/Accordion=0/)
  await probe('Save','tap 479 1854',/ActionButton=success.*Tabs=route/,/Tabs=route.*Tabs=route/,1100)
  await probe('Interrupt','tap 944 1063',/Sweep=interrupted frames=[1-9]/,/Tabs=route/)
  await act('swipe 920 530 920 1990 350')
}


// The wave has its own window in Vapor. The main activity can remain static
// while this window draws. Sample overlapping rings, excluding a single still
// cover frame. Do not extrapolate the time before/after the observed window.
async function waveProbe({app,num,act,tab,run}) {
  await tab(2,true)
  await act('swipe 920 1990 920 530 350')
  await wait(950)
  const cmd='tap 541 1854'
  if (app==='A') {
    const capabilities=await run("({transition:typeof document.startViewTransition==='function',reduced:matchMedia('(prefers-reduced-motion: reduce)').matches})")
    assert(await run("document.querySelector('[data-page=plan] button[aria-busy]').dataset.state==='idle'"))
    await act(cmd)
    await wait(1000)
    const active=await run("document.documentElement.hasAttribute('data-sweep')")
    await wait(4200)
    assert.equal(await run(tabQuery),'route')
    save({app,num,name:'SavePath',cmd,ok:true,capabilities,active})
    console.log('App-Vue save',capabilities,active)
  } else {
    const before=(await log()).split('\n').at(-1)
    const popups=async ()=>(await shell('dumpsys SurfaceFlinger --list')).split(/\r?\n/)
      .filter(line=>/^PopupWindow:[a-zA-Z0-9]+#\d+$/.test(line))
    const old=await popups()
    await act(cmd)
    await wait(790)
    const added=(await popups()).filter(id=>!old.includes(id))
    assert.equal(added.length,1,'Missing or ambiguous transition window')
    const name=added[0]
    const ts=new Set()
    const samples=[]
    for(let i=0;i<10;i++) {
      const lines=(await shell(focus(app)+'; dumpsys SurfaceFlinger --latency '+name)).split(/\r?\n/)
      const at=lines.indexOf(name)
      if(at<1) break
      const times=lines.slice(at+1).map(s=>Number(s.split(/\s+/)[1]))
        .filter(t=>t>0 && t<Number.MAX_SAFE_INTEGER)
      if(times.length>0) {
        assert(!ts.size || times.some(t=>ts.has(t)),'Truncated transition ring')
        times.forEach(t=>ts.add(t))
        samples.push(ts.size)
      }
      await wait(410)
    }
    await wait(1050)
    const recent=(await log()).split('\n')
    assert(recent.includes(before))
    const events=recent.slice(recent.lastIndexOf(before)+1).join('\n')
    assert.equal(events.match(/Tabs=route/g)?.length,1)
    const submitted=Number(events.match(/Sweep=finish frames=(\d+)/)?.[1])
    assert(submitted>0 && samples.length>=5 && ts.size>25)
    const times=[...ts].sort((a,b)=>a-b)
    const frames=times.map(t=>round((t-times[0])/1e6))
    const gaps=frames.slice(2).map((v,i)=>v-frames[i+1])
    const observed=frames.at(-1)-frames[1]
    assert(observed>=3000 && observed<=4500)
    const stats={submitted,count:frames.length-1,coverGap:frames[1],observed:round(observed),
      fps:round(1000*gaps.length/observed),gap:round(Math.max(...gaps)),
      p95:round(quantile(gaps,0.95)),over50:gaps.filter(g=>g>50).length}
    save({app,num,name:'WaveWindow',cmd,ok:true,samples,frames,...stats})
    console.log('Vapor wave',JSON.stringify(stats))
  }
  await act('swipe 920 530 920 1990 350')
  await wait(850)
}
