// Check the actual scrollable width, usable preview area and header at several
// sizes. Overflow hidden outside the document must not hide interactive controls.
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {launch,openTab,sleep,PHONE,DESKTOP} from '../../../lib/cdp.mjs'
import {PAGES,centre} from '../../../kit/pages.mjs'

const [out,side='b',pick='all',...flags]=process.argv.slice(2)
assert.ok(['a','b'].includes(side)&&out)
const base=side==='a'?'http://127.0.0.1:5221':'http://127.0.0.1:5222'
const paths=pick==='all'?[...PAGES.filter(p=>p.path.startsWith('/components/')).map(p=>p.slug),
  'sheet','thinking-orbs','swipe-list','tab-bar']:pick.split(',')
const screens=flags.includes('--wide')?[[1280,820,'zh-CN','light'],[1440,900,'en','dark']]:
  [[320,700,'en','dark'],[360,740,'zh-CN','light'],[393,780,'zh-CN','dark'],[430,880,'en','light']]
const summary={side,paths,screens,complete:false,rows:[],issues:[],errors:[]}
const save=()=>writeFileSync(join(out,'checks.json'),JSON.stringify(summary,null,2)+'\n')
const browser=await launch()
mkdirSync(out,{recursive:true})
function geometry(){
  const root=document.documentElement
  const stage=document.querySelector('.docs-primary .detail-stage')
  const header=document.querySelector('.site-header')
  const bounds=el=>{
    const r=el.getBoundingClientRect()
    return [r.x,r.y,r.width,r.height].map(v=>Math.round(v*10)/10)
  }
  const visible=el=>{
    const r=el.getBoundingClientRect()
    if(r.width<5||r.height<5||r.bottom<0||r.top>innerHeight||!el.checkVisibility({visibilityProperty:true,opacityProperty:true}))return false
    if(el.closest('[hidden],[aria-hidden=true],[inert]'))return false
    for(let a=el.parentElement;a&&a!==stage;a=a.parentElement){
      const style=getComputedStyle(a)
      if(style.overflowX==='visible')continue
      const ar=a.getBoundingClientRect()
      if(ar.right<=r.left||ar.left>=r.right)return false
    }
    return true
  }
  const items=[...stage.querySelectorAll('button,input,select,a[href],[role=radio],[role=switch],[role=slider],[role=combobox]')].filter(visible)
  const overflow=items.filter(el=>{
    const r=el.getBoundingClientRect()
    return r.left < -1 || r.right > root.clientWidth+1
  }).map(el=>[el.tagName,el.getAttribute('role')||el.className?.toString().slice(0,45),bounds(el)])
  const canvases=[...stage.querySelectorAll('canvas')].filter(c=>c.width>0&&c.height>0)
  const ready=[...stage.querySelectorAll('[data-glass-ready]')].length
  return {url:location.pathname,lang:root.lang,dark:root.classList.contains('dark'),
    width:innerWidth,height:innerHeight,client:root.clientWidth,scroll:root.scrollWidth,scale:visualViewport?.scale,
    stage:bounds(stage),header:bounds(header),ready,canvases:canvases.length,controls:items.length,overflow}
}
try{
 for(const [width,height,locale,theme] of screens){
  const small=width<1000
  const phone={...(small?PHONE:DESKTOP),width,height,dpr:small?2:1,cpu:1}
  const inject=['localStorage.setItem("liquidglass-vue-language","'+locale+'");localStorage.setItem("liquidglass-vue-theme","'+theme+'")']
  const tab=await openTab(browser,{phone,theme,inject})
  const {send,on,evaluate,waitFor}=tab
  on('Runtime.exceptionThrown',e=>summary.errors.push([width,e.exceptionDetails.text]))
  on('Runtime.consoleAPICalled',e=>{if(e.type==='error')summary.errors.push([width,e.args[0].value])})
  try{
   await send('Network.setBlockedURLs',{urls:['*v.akalan.dev*','*api.github.com*','*api.open-meteo.com*']})
   for(const slug of paths){
    const path='/components/'+slug
    const row={width,height,locale,theme,slug}
    summary.rows.push(row)
    try{
      const link='document.querySelector('+JSON.stringify('#docs-nav-links a[href="'+path+'"]')+')'
      if(summary.rows.length===1||slug===paths[0]||!await evaluate('!!'+link))await tab.goto(base+path)
      else await evaluate(link+'.click()')
      await waitFor('location.pathname==='+JSON.stringify(path)+' && document.fonts.status==="loaded" && document.querySelector('+JSON.stringify('.docs-primary .detail-stage[data-stage="'+slug+'"] .demo-content > *')+')',16000)
      await centre(tab)
      await sleep(850)
      row.actual=await evaluate('('+geometry+')()')
      const a=row.actual
      assert.equal(a.url,path)
      assert.equal(a.lang,locale)
      assert.equal(a.dark,theme==='dark')
      assert.equal(a.width,width)
      assert.equal(a.height,height)
      assert.ok(a.scroll<=a.client+1&&a.stage[0]>=0&&a.stage[0]+a.stage[2]<=width+1)
      assert.ok(a.stage[1]<height && a.stage[1]+a.stage[3]>a.header[1]+a.header[3])
      assert.ok(a.header[1]>=-1&&a.header[1]<2)
      assert.deepEqual(a.overflow,[])
      row.ok=true
    }catch(error){
      row.ok=false
      row.reason=error.message.slice(0,280)
      summary.issues.push([width,slug,row.reason])
      const shot=await send('Page.captureScreenshot',{format:'png'}).catch(()=>null)
      if(shot)writeFileSync(join(out,width+'-'+slug+'.png'),Buffer.from(shot.data,'base64'))
    }
    save()
   }
  }finally{await tab.close()}
  console.log(width,locale,theme,summary.rows.filter(r=>r.width===width&&r.ok).length+'/'+paths.length)
 }
}finally{await browser.close();save()}
summary.complete=summary.rows.length===screens.length*paths.length
save()
if(!summary.complete||summary.issues.length||summary.errors.length){
 console.log(summary.issues.slice(0,3),summary.errors.slice(0,3))
 process.exitCode=1
}
