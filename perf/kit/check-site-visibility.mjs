// Deliver two ordered IntersectionObserver records for one site target in
// the same callback. Other observers still receive native notifications.
// node perf/kit/check-site-visibility.mjs --url http://127.0.0.1:5222 --out perf/out/observers [--src src]
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { launch, openTab, PHONE, sleep } from '../lib/cdp.mjs'
const {values} = parseArgs({options:{
  url:{type:'string',default:'http://127.0.0.1:5222'}, out:{type:'string',default:'perf/out/observers'},
  src:{type:'string'}, before:{type:'boolean'},
}})
const out=resolve(values.out)
mkdirSync(out,{recursive:true})
function intercept(){
  const slots=new Map()
  const reports=window.report={weather:0,delivered:[]}
  const fetch=window.fetch
  window.fetch=function(input,...other){
    if(String(input?.url??input).startsWith('https://api.open-meteo.com/')){
      reports.weather++
      return Promise.resolve(Response.json({ current:{time:'2026-12-27T00:00',temperature_2m:19,weather_code:1},
        daily:{temperature_2m_max:[23],temperature_2m_min:[11]} }))
    }
    return fetch.call(this,input,...other)
  }
  // Do not let an idle prefetch populate the grid before the simulated scroll.
  window.requestIdleCallback=()=>1
  window.cancelIdleCallback=()=>{}
  const Native=IntersectionObserver
  window.IntersectionObserver=class extends Native {
    constructor(cb,opts){
      super(cb,opts)
      this.receive=cb
      this.margin=opts?.rootMargin??''
    }
    observe(el){
      const key=el.matches('.hero')&&this.margin.startsWith('-64px')?'hero'
        :el.matches('.hero-glass-stage')?'stage'
        :el.matches('.orbit-track')&&this.margin.includes('-1px')?'orbit'
        :el.matches('section[aria-labelledby=home-install-title]')&&this.margin==='600px'?'install'
        :el.matches('.card-scene')&&el.closest('.docs-primary')?'card':null
      if(!key)return super.observe(el)
      slots.set(key,vis=>{
        const now=performance.now()
        reports.delivered.push([key,...vis])
        this.receive(vis.map((isIntersecting,i)=>({isIntersecting,target:el,time:now+i,intersectionRatio:+isIntersecting})),this)
      })
    }
  }
  window.has=(...keys)=>keys.every(key=>slots.has(key))
  window.feed=(keys,on)=>{ for(const key of keys)slots.get(key)([!on,on]) }
  window.inspect=()=>({
    ...reports,
    hero:!!document.querySelector('.hero .scenery.moving'),
    tiles:document.querySelectorAll('.orbit-track .tile').length,
    mounted:document.querySelectorAll('.orbit-track .tile > :nth-child(2)').length,
    highlighted:!!document.querySelector('.home-install-example code span'),
    value:document.querySelector('.docs-primary .card-scene .temperature')?.textContent??'',
    standalone:!!document.querySelector('.hero-glass-canvas')&&!document.querySelector('.hero-glass-fallback'),
  })
}
const browser=await launch()
const rows=[]
try{
  async function test(url,kind,visible){
    const keys=kind==='home'?['hero','orbit','install']:[kind]
    const expected = visible!==!!values.before
    const tab=await openTab(browser,{phone:{...PHONE,dpr:2},inject:['('+intercept+')()']})
    const errors=[]
    tab.on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.exception?.description??e.exceptionDetails.text))
    tab.on('Runtime.consoleAPICalled',e=>{if(e.type==='error')errors.push(e.args.map(a=>a.value??a.description))})
    const row={kind,visible,expected,errors}
    rows.push(row)
    try{
      await tab.send('Network.setBlockedURLs',{urls:['*api.github.com*','*api.open-meteo.com*','*v.akalan.dev*']})
      await tab.goto(url)
      await tab.waitFor('has(...'+JSON.stringify(keys)+')',20000)
      if(kind==='home')await tab.waitFor('!document.querySelector(".brand-curtain.is-active")&&!!document.querySelector(".hero .scene-controls")',15000)
      row.before=await tab.evaluate('inspect()')
      await tab.evaluate('feed('+JSON.stringify(keys)+','+visible+')')
      if(kind==='home'){
        if(expected)await tab.waitFor('inspect().highlighted && inspect().hero && inspect().mounted===inspect().tiles',18000)
        else await sleep(1400)
      }else if(kind==='card' && expected)await tab.waitFor('inspect().value.includes("19")',6000)
      else if(kind==='stage'&&expected)await tab.waitFor('inspect().standalone',30000)
      else await sleep(900)
      const r=row.after=await tab.evaluate('inspect()')
      assert.deepEqual(errors,[])
      assert.equal(r.delivered.length,keys.length)
      if(kind==='home'){
        assert.equal(r.hero,expected)
        assert.ok(r.tiles>0)
        assert.equal(r.mounted,expected?r.tiles:0)
        assert.equal(r.highlighted,expected)
      }else if(kind==='card'){
        assert.equal(r.weather,expected?1:0)
        assert.equal(r.value,expected?'19°':'')
      }else assert.equal(r.standalone,expected)
      row.ok=true
    }catch(e){
      row.error=e.message
      row.after??=await tab.evaluate('inspect()').catch(()=>null)
      process.exitCode=1
    }finally{
      await tab.close()
      writeFileSync(join(out,'checks.json'),JSON.stringify(rows,null,2)+'\n')
      console.log(kind,visible,row.ok?'ok':row)
    }
  }
  for(const visible of [true,false]){
    await test(values.url+'/','home',visible)
    await test(values.url+'/components/card','card',visible)
  }
  // HeroGlass is not currently used by HomeView. Mount it separately.
  if(values.src){
    const {build,preview}=await import('vite')
    const {default:vue}=await import('@vitejs/plugin-vue')
    const root=mkdtempSync(resolve('perf/out/standalone-hero-'))
    writeFileSync(join(root,'index.html'),'<meta name="viewport" content="width=device-width"><div id="app" style="height:500px;position:relative"></div><script type="module" src="/main.js"></script>')
    writeFileSync(join(root,'main.js'),"import {createApp} from 'vue';import Hero from '@hero';createApp(Hero).mount('#app')")
    const config={configFile:false,publicDir:false,logLevel:'error',root,plugins:[vue()],
      resolve:{alias:{'@hero':resolve(values.src,'site/HeroGlass.vue').replaceAll('\\','/')}}}
    await build(config)
    const server=await preview({...config,preview:{host:'127.0.0.1',port:0}})
    try{for(const v of [true,false])await test(server.resolvedUrls.local[0],'stage',v)}
    finally{await server.close()}
  }
}finally{await browser.close()}
