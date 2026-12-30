// Run from the checkout root. No server or project build is started.
// node perf/kit/catalog-docs/check.mjs --src src --url http://127.0.0.1:5222 --out perf/out/catalog-docs/full
// Add --pages menu,slider,input,changelog to repeat specific pages. --static never launches Chrome.
import { parseArgs } from 'node:util'
import { dirname, join, resolve } from 'node:path'
import { mkdirSync, writeFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { metadata, expectedCode, hash, i18n } from './manifest.mjs'
import { signatures, instrument } from './panels.mjs'

const {values:opts}=parseArgs({options:{
  src:{type:'string',default:'src'},url:{type:'string',default:'http://127.0.0.1:5222'},
  out:{type:'string',default:'perf/out/catalog-docs/full'},pages:{type:'string'},
  'skip-settings':{type:'boolean'},'static':{type:'boolean'},
}})
const meta=metadata(opts.src)
const normal=s=>s?.replace(/\s+/g,' ').trim()
const local=(x,lang)=>normal(i18n(x,lang))
const nameOf=(entry,lang)=>lang==='en'?entry.englishName:entry.name
const modes=[['light','zh-CN'],['light','en'],['dark','en'],['dark','zh-CN']]
const all=[...meta.pages,{slug:'changelog',guide:true,examples:[],updates:meta.updates}]
const requested=new Set(opts.pages?.split(',').map(s=>s.trim()).filter(Boolean)??all.map(p=>p.slug))
const pages=all.filter(p=>requested.has(p.slug))
if (!pages.length||pages.length!==requested.size)throw Error('Unknown --pages slug. Choose a catalog slug or changelog.')
for (const p of meta.pages)for(const e of p.examples) {
  if (!signatures[e.name]) throw Error('Missing preview signature for '+e.name)
  for(const label of signatures[e.name][3]||[])if(!e.source.includes(label))throw Error('Stale marker in '+e.name+': '+label)
}
const origin=new URL(opts.url).origin
const out=resolve(opts.out)
const file=out.endsWith('.json')?out:join(out,'report.json')
const pendingSet=meta.pending.map(c=>c.key)
const sourceCount=pages.reduce((n,p)=>n+p.examples.length,0)
const nSettings=opts['skip-settings']?0:pages.reduce((n,p)=>n+p.examples.filter(e=>e.surface).length,0)
const report={version:1,started:new Date().toISOString(),url:origin,src:opts.src,selected:pages.map(p=>p.slug),
  strategy:{themes:['light','dark'],languages:['zh-CN','en'],reducedMotion:true,clipboard:'intercepted navigator.clipboard.writeText argument',preview:'rendered DOM signature, localized tab, preview module and lazy source'},
  manifest:meta.info,targets:{pages:pages.length,states:pages.length*4,previews:sourceCount*4,localizedCopies:sourceCount*4,extraSettings:nSettings},
  pages:[],errors:[],valid:false}
const summarize=()=>{
  const rows=report.pages.flatMap(p=>p.states)
  const copies=rows.flatMap(r=>r.copies)
  const variants=rows.flatMap(r=>r.settings)
  const previews=rows.flatMap(r=>r.previews)
  const detail=rows.filter(r=>r.kind==='component')
  const guide=rows.filter(r=>r.kind==='guide')
  const covered=(states,keys)=>keys.filter(key=>modes.every(([theme,lang])=>states.some(r=>r.theme===theme&&r.lang===lang&&r.matched?.includes(key)))).length
  const wanted=pages.filter(p=>!p.guide).flatMap(p=>p.updates.filter(u=>u.version==='unreleased').map(u=>u.key))
  report.summary={
    pages:report.pages.length,passedPages:report.pages.filter(p=>p.ok).length,states:rows.length,
    previews:previews.filter(x=>x.ok).length,localizedCopies:copies.filter(c=>c.ok).length,
    extraSettings:variants.filter(c=>c.ok).length,copiesWithHighlighting:copies.filter(c=>c.highlighted).length,
    upcomingInDetail:covered(detail,wanted),upcomingDetailTarget:wanted.length,
    upcomingInGuide:covered(guide,pendingSet),upcomingGuideTarget:requested.has('changelog')?pendingSet.length:0,
    siteNotesInAllModes:guide.length===4&&guide.every(r=>r.timelineOK)?meta.siteNotes.length:0,
    errors:report.pages.reduce((n,p)=>n+p.errors.length+p.console.length+p.glErrors.length,report.errors.length),
  }
  const s=report.summary,t=report.targets
  report.valid=!s.errors&&s.pages===t.pages&&s.passedPages===s.pages&&s.states===t.states&&
    s.previews===t.previews&&s.localizedCopies===t.localizedCopies&&s.extraSettings===t.extraSettings&&
    s.upcomingInGuide===s.upcomingGuideTarget&&s.upcomingInDetail===s.upcomingDetailTarget&&
    (!requested.has('changelog')||s.siteNotesInAllModes===meta.siteNotes.length)
}
const save=()=>{
  summarize()
  mkdirSync(dirname(file),{recursive:true})
  writeFileSync(file,JSON.stringify(report,null,2)+'\n')
}

const localized=(path,lang)=>lang==='en'?'/en'+path:path
function detailExpected(page,lang){
  const changes=page.updates
  return {
    exists:!!changes.length,heading:changes.length?(lang==='en'?'Changelog':'更新日志'):null,
    toc:changes.length?localized('/components/'+page.slug+'#changelog',lang):null,more:changes.length?localized('/guide/changelog',lang):null,
    entries:changes.map(c=>({
      date:c.date,
      title:(c.version==='unreleased'?(lang==='en'?'Upcoming':'待发布'):'v'+c.version)+' '+local(c.title,lang),
      description:local(c.description,lang),visible:true,
    })),
  }
}
function guideExpected(lang){
  return meta.timeline.map(n=>({
    date:n.date,title:local(n.title,lang),description:n.description?local(n.description,lang):null,
    links:(n.links??(n.link?[n.link]:[])).map(l=>({path:localized(l.path,lang),label:local(l.label,lang)})),
    groups:(n.groups??[]).map(g=>g.map(c=>({
      path:localized('/components/'+c.component,lang),label:nameOf(c.entry,lang),title:local(c.title,lang),
      description:local(c.description,lang),visible:true,
    }))),
  }))
}
const discrepancy=(expected,actual)=>{
  const a=typeof expected==='string'?expected:JSON.stringify(expected)??'undefined'
  const b=typeof actual==='string'?actual:JSON.stringify(actual)??'undefined'
  let pos=0
  while(pos<Math.min(a.length,b.length)&&a[pos]===b[pos])pos++
  return {pos,expected:a.slice(Math.max(0,pos-48),pos+120),actual:b.slice(Math.max(0,pos-48),pos+120)}
}
const checks=(p,stage)=>(ok,note,extra)=>{if(!ok)p.errors.push({stage,note,...extra})}
const changed=(a,b)=>!isDeepStrictEqual(a,b)
async function exercise(browser,cdp,page){
  const rec={slug:page.slug,states:[],errors:[],console:[],glErrors:[],assets:[],ok:false}
  report.pages.push(rec)
  const tab=await cdp.openTab(browser,{phone:cdp.DESKTOP,theme:'light',inject:['('+instrument+')()']})
  const {evaluate,waitFor,send,on}=tab
  const n=page.examples.length
  const allIndices=page.examples.map((_,i)=>i)
  const rules=page.examples.map(e=>signatures[e.name])
  const path=page.guide?'/guide/changelog':'/components/'+page.slug+(page.updates.length?'#changelog':'')
  const call=(key,...args)=>evaluate('__docs.'+key+'('+args.map(x=>JSON.stringify(x)).join(',')+')')
  const settle=()=>evaluate('(async()=>{await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);return true})()')
  let step='navigation', firstAssets
  const info=(type,text)=>rec.console.push({stage:step,type,text:String(text).slice(0,720)})
  const mouse=async selector=>{
    const q='document.querySelector('+JSON.stringify(selector)+')'
    await waitFor(q+'?.getClientRects().length',5500)
    const pt=await evaluate('(()=>{const e='+q+',r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()')
    for(const type of ['mouseMoved','mousePressed','mouseReleased'])await tab.mouse(type,...pt)
  }
  async function switchLanguage(lang){
    await mouse('.header-language')
    await waitFor('document.querySelector(".header-language")?.getAttribute("aria-expanded")==="true"',5500)
    await settle()
    await mouse('.language-menu [lang="'+lang+'"]')
    await waitFor('document.documentElement.lang==='+JSON.stringify(lang)+'&&!document.querySelector(".header-language[aria-expanded=true]")',6500)
    await settle()
  }
  async function switchTheme(){
    // After switching from Chinese to English the desktop toolbar uses this label.
    await mouse('button.header-button[aria-label="Switch to dark mode"]')
    await waitFor('document.documentElement.classList.contains("dark")&&!document.documentElement.hasAttribute("data-sweep")',18000)
    await settle()
  }
  async function showCode(){
    await call('setTab','code')
    await waitFor('__docs.codeReady('+n+')',15000)
    await settle()
  }
  async function showPreview(){
    await call('setTab','preview')
    await waitFor('__docs.previewReady('+n+')',9000)
    await settle()
  }
  async function preview(state){
    const rows=await call('previews',rules)
    const check=checks(rec,step)
    for(const [i,r] of rows.entries()){
      const e=page.examples[i]
      const heading=page.headings[state.lang][i]
      const expected=heading??(state.lang==='en'?'Example preview':'例子预览')
      const ok=r.stage===page.slug&&r.primary===(i===0)&&r.heading===normal(heading)&&r.label===expected&&r.match&&r.tabsOK&&
        r.surface===(e.surface?3:0)&&(!e.surface||r.active===local(e.name==='card'?['磨砂','Frosted']:['混合','Hybrid'],state.lang))&&r.toggle===(e.control?'false':null)
      state.previews.push({name:e.name,...r,ok})
      check(ok,'preview identity, toolbar or tabs',{example:e.name,actual:r,expected})
    }
  }
  async function compare(state,indices,extra=false){
    const check=checks(rec,step)
    const rows=await call('copy',indices)
    for(const r of rows){
      const e=page.examples[r.index]
      const settings=extra?{surface:'liquid',...(e.control?{[e.control]:true}:{})}:undefined
      const want=extra?expectedCode(e,state.lang,meta.pkg.name,settings):e.localized[state.lang]
      const ok=r.displayed===want.code&&r.copy===want.code&&r.count===1&&r.correctTab&&
        r.status===(state.lang==='en'?'Copied':'已复制')&&r.label===(state.lang==='en'?'Copy code':'复制代码')&&
        r.dependency===e.source.includes('lucide-vue-next')
      const row={name:e.name,settings,bytes:want.bytes,expected:want.digest,displayed:hash(r.displayed??''),
        copied:hash(r.copy??''),status:r.status,button:r.label,highlighted:r.highlighted,
        writes:r.count,correctTab:r.correctTab,dependency:r.dependency,ok}
      ;(extra?state.settings:state.copies).push(row)
      check(ok,'displayed SFC, copy or feedback',{...row,
        displayDiff:r.displayed!==want.code?discrepancy(want.code,r.displayed):undefined,
        copyDiff:r.copy!==want.code?discrepancy(want.code,r.copy):undefined})
    }
  }
  async function timeline(state){
    const check=checks(rec,step)
    if(!page.guide){
      const actual=await call('detail')
      const want=detailExpected(page,state.lang)
      state.timelineOK=!changed(want,actual)
      if(!state.timelineOK)check(false,'component changelog mismatch',discrepancy(want,actual))
      state.matched=page.updates.filter((c,i)=>c.version==='unreleased'&&!changed(actual.entries[i],want.entries[i])).map(c=>c.key)
      state.releaseCount=actual.entries.length
    }else{
      await call('expand')
      await settle()
      const actual=await call('guide')
      const want=guideExpected(state.lang)
      const expectedDetails=want.filter(e=>e.groups.length>1).length
      state.timelineOK=!changed(want,actual.entries)&&actual.closed===0&&actual.expanded===expectedDetails&&
        actual.heading===(state.lang==='en'?'Changelog':'更新日志')&&actual.version?.endsWith('v'+meta.pkg.version)
      state.matched=[]
      state.timelineCount=actual.entries.length
      state.expanded=actual.expanded
      for(const [i,entry] of meta.timeline.entries()){
        if(!entry.groups)continue
        const expected=want[i].groups.flat()
        const observed=actual.entries[i]?.groups.flat()??[]
        for(const [j,c] of entry.groups.flat().entries()){
          if(c.version==='unreleased'&&!changed(observed[j],expected[j]))state.matched.push(c.key)
        }
      }
      if(!state.timelineOK)check(false,'global changelog, disclosure, links or copy mismatch',{
        actualHeading:actual.heading,version:actual.version,expanded:actual.expanded,closed:actual.closed,expectedDetails,
        ...discrepancy(want,actual.entries),
      })
    }
  }
  async function chunks(){
    const check=checks(rec,step)
    const loaded=await call('assets')
    for(const e of page.examples){
      // The current build names the two chunks explicitly. In older builds
      // only their hashes differed. A source present before the click fails.
      const files=role=>new RegExp('^'+e.name+'-'+role+'[A-Za-z0-9_-]{8}\\.js$')
      const named=firstAssets.some(f=>files('preview-').test(f))
      const previewPattern=files(named?'preview-':'')
      const sourcePattern=files(named?'source-':'')
      const preview=firstAssets.filter(f=>previewPattern.test(f))
      const source=loaded.filter(f=>sourcePattern.test(f)&&!firstAssets.includes(f))
      rec.assets.push({name:e.name,preview,source})
      check(preview.length===1&&source.length===1,'expected a preview module followed by one lazy source module',{name:e.name,preview,source})
    }
  }
  try {
    await send('Network.setBlockedURLs',{urls:['*v.akalan.dev*','*api.github.com*','*api.open-meteo.com*']})
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'},{name:'prefers-color-scheme',value:'light'}]})
    await send('Log.enable')
    on('Log.entryAdded',({entry:e})=>{if(e.level==='error'&&(!e.url||e.url.startsWith(origin)))info(e.level,e.text)})
    on('Runtime.consoleAPICalled',e=>{if(/warning|error/.test(e.type))info(e.type,e.args.map(a=>a.value??a.description).join(' '))})
    on('Runtime.exceptionThrown',e=>info('exception',e.exceptionDetails.exception?.description??e.exceptionDetails.text))
    on('Network.responseReceived',({response:r})=>{if(r.url.startsWith(origin)&&r.status>=400)info('http',r.status+' '+r.url)})
    await tab.goto(origin+path)
    await waitFor(page.guide?'!!document.querySelector(".timeline-entry .timeline-item")':'__docs.ready('+n+')',18000)
    await settle()
    rec.anchor=await evaluate('(()=>{const e=document.querySelector("#changelog");return {hash:location.hash,scrollY,section:e?.id,top:e?.getBoundingClientRect().top}})()')
    if(!page.guide&&page.updates.length)checks(rec,step)(rec.anchor.hash==='#changelog'&&rec.anchor.section==='changelog','missing detail anchor')
    await evaluate('scrollTo({top:0,behavior:"instant"})')
    await settle()
    if(n)firstAssets=await call('assets')
    for(const [i,[theme,lang]] of modes.entries()){
      step=theme+'/'+lang
      const state={kind:page.guide?'guide':'component',theme,lang,previews:[],copies:[],settings:[]}
      rec.states.push(state)
      if(i===1||i===3)await switchLanguage(lang)
      else if(i===2)await switchTheme()
      const actual=state.ui=await call('state')
      const check=checks(rec,step)
      const heading=page.guide?(lang==='en'?'Changelog':'更新日志'):nameOf(page,lang)
      check(actual.lang===lang&&actual.theme===theme&&actual.themeSaved===theme&&
        actual.url===localized(path,lang)&&actual.title.includes(page.guide&&lang==='en'?'Releases':page.guide?'版本更新':heading)&&actual.title.endsWith(' | LiquidGlass-Vue')&&actual.heading===heading&&
        (page.guide||actual.component===page.component),'wrong page, title or locale',{actual,path,heading})
      await timeline(state)
      if(n){
        if(i===0||i===2){
          await preview(state)
          await showCode()
          await compare(state,allIndices)
          if(i===0)await chunks()
        }else{
          // Locale changes while Code stays open exercise cached raw source.
          await waitFor('__docs.codeReady('+n+')',7500)
          await compare(state,allIndices)
          await showPreview()
          await preview(state)
        }
        if(i===3&&!opts['skip-settings']){
          const indices=allIndices.filter(j=>page.examples[j].surface)
          if(indices.length){
            await call('controls',indices)
            await settle()
            const rows=await call('previews',rules)
            for(const j of indices){
              check(rows[j].active==='液态'&&rows[j].toggle===(page.examples[j].control?'true':null),
                'material or extra control did not change',{example:page.examples[j].name,actual:rows[j]})
            }
            await showCode()
            await compare(state,indices,true)
            await showPreview()
          }
        }
      }
      const gl=await call('errors')
      if(gl.length)rec.glErrors.push({step,gl})
    }
  }catch(e){
    const info=await evaluate('({state:window.__docs?.state(),panels:[...document.querySelectorAll(".example-panel")].map(p=>({classes:p.className,selected:p.querySelector(".example-tabs [aria-selected=true]")?.textContent,loading:p.querySelector(".example-loading")?.textContent,content:p.querySelector(".demo-content")?.innerHTML.slice(0,150)})),menu:document.querySelector(".language-menu")?.outerHTML.slice(0,320)})').catch(()=>null)
    rec.errors.push({stage:step,error:e.message,info})
  }finally{
    await tab.close()
    rec.ok=rec.states.length===4&&!rec.errors.length&&!rec.console.length&&!rec.glErrors.length
    console.log(page.slug,rec.ok?'PASS':'FAIL',rec.states.length+' modes',rec.states.flatMap(s=>s.copies).length+' copies')
    if(!rec.ok)console.warn(JSON.stringify([rec.errors[0],rec.console[0],rec.glErrors[0]]))
    save()
  }
}

if(opts.static){
  for(const lang of ['zh-CN','en']){
    const entries=guideExpected(lang)
    if(entries.flatMap(e=>e.groups.flat()).length!==meta.updates.length)throw Error('Invalid grouped update count')
    for(const p of meta.pages)if(detailExpected(p,lang).entries.length!==p.updates.length)throw Error('Incomplete '+p.slug)
  }
  console.log(JSON.stringify({targets:report.targets,keys:meta.updates.length,upcoming:meta.pending.length,site:meta.siteNotes.length,unique:meta.info.keysUnique}))
}else{
  const cdp=await import('../../lib/cdp.mjs')
  cdp.needWebSocket()
  report.strategy.profile=cdp.DESKTOP
  let browser
  try{
    browser=await cdp.launch()
    for(const p of pages){
      try{await exercise(browser,cdp,p)}
      catch(e){report.errors.push({page:p.slug,error:e.stack});save()}
    }
  }catch(e){report.errors.push({error:e.stack})}
  finally{
    await browser?.close()
    report.finished=new Date().toISOString()
    save()
  }
  console.log(file,JSON.stringify(report.summary))
  if(!report.valid)process.exitCode=1
}
