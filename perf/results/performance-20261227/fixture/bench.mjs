import {launch,sample} from './sample.mjs'
import {measuresOf} from '../../../kit/measure.mjs'
import {pageOf} from '../../../kit/pages.mjs'

import {spawn} from 'node:child_process'
import {writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {setTimeout as sleep} from 'node:timers/promises'
const root=fileURLToPath(new URL('.',import.meta.url))
const [mode='all',...names]=process.argv.slice(2)
if (!/^[a-z0-9-]+$/.test(mode)) throw Error('Missing or invalid mode')
if(!names.length) names.push('slider','switch','checkbox','tabs','many','button','cards','gather','bar','select8','select40','select80','sweep')
if(mode==='optimized'&&!names.includes('cards')) names.push('cards')
const smoke=mode.startsWith('pilot')
const dir=root+mode+'/'
mkdirSync(dir,{recursive:true})
const ports=Object.fromEntries([...(process.env.SIDES||'ca')].map(s=>[s,{a:5231,b:5232,c:5233,d:5234,e:5235,f:5236}[s]]))
const servers=Object.entries(ports).map(([s,p])=>spawn(process.execPath,['perf/lib/serve.mjs',root+'dist-'+s,String(p)],{stdio:'inherit',windowsHide:true}))
function state(){
 const kind=document.querySelector('main').className
 const all=s=>Array.from(document.querySelectorAll(s))
 const rect=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(v=>+v.toFixed(2))}
 return {kind,invalid:window.invalid,value:document.querySelector("main input")?.value,slide:all('main [role=tab]').findIndex(e=>e.ariaSelected==='true')+1,viewport:[innerWidth,innerHeight,devicePixelRatio],y:scrollY,main:rect(document.querySelector('main')),
 roles:all('main [role],main button').slice(0,12).map(e=>[e.role||e.getAttribute('role')||e.tagName,e.getAttribute('aria-checked')||e.getAttribute('aria-valuenow')||e.getAttribute('aria-selected')||e.getAttribute('aria-current'),...rect(e)]),
 canvases:all('main canvas').slice(0,12).map(c=>[c.width,c.height]), ready:all('[data-glass-ready]').length,
 history:window.record?.slice(),started:window.started, snapshots:all('body > canvas').length, overlays:all('body > canvas').filter(c=>c.offsetWidth>0&&c.offsetHeight>0&&getComputedStyle(c).visibility!=='hidden').length, text:document.querySelector('main').textContent.trim().slice(0,60)}
}
function check(){
 const s=state();s.panel=window.panel
 const painted=[...document.querySelectorAll('main canvas')].filter(c=>c.width&&c.height).map(c=>{
  const data=c.getContext('2d')?.getImageData(0,0,c.width,c.height).data
  return data?.some((v,i)=>i%4===3&&v>0)??false
 })
 return {before:window.before,after:s,painted}
}
function scenario(slug){
 const base={many:'switch',select8:'select',select40:'select',select80:'select',gather:'button',cards:'card',bar:'tabs'}[slug]??slug
 let steps=pageOf(base).steps
 if(slug==='input'){
 const press=['tap',{sel:'button[type=submit]'}],focus=['focus',{sel:'input'}]
 steps=[press,['wait',600],focus,['type','me'],['wait',460],press,['wait',620],focus,['type','@a.co'],['wait',550],press]
 }
 if(slug==='carousel')steps=[['drag',{sel:'main',page:true},[.75,.32],[.20,.32],14,16]]
 if(slug==='bar')steps=[['drag',{sel:'main',page:true},[.17,.5],[.83,-1.1],18,20]]
 if(slug==='cards')steps=[] // sample.mjs drives a fixed scroll distance.
 if(slug==='gather'||slug==='sweep')steps=[['tap',{sel:'button'}]]
 return {slug,inspect:mode==='pilot-visible'||mode==='pilot-wait',waitPanel:mode==='pilot-wait',path:'/components/'+slug,steps,after:slug==='sweep'?6300:slug==='gather'?2200:1200,
 prepare:async tab=>{await tab.evaluate('window.invalid=0;document.addEventListener("invalid",()=>window.invalid++,true);window.before=state()')}}
}
function valid(slug,r,m){
 const {before:b,after:a,painted}=r.extra
 const rec=a.history, result=rec.join()
 const effects=['sweep','gather'].includes(slug)
 if(b.viewport.join()!=='393,780,2'||a.viewport.join()!=='393,780,2'||r.log.length||r.errors.length||!m['ctx.live']||!m['motion.draws']||!m['motion.frames']||r.dump.contexts.some(c=>c.state==='lost'))return false
 if(!effects&&(!painted.some(Boolean)||!m['load.firstGlass']||!m['motion.copies']))return false
 switch(slug){
 case 'input':return a.value==='me@a.co'&&rec.at(-1)==='success'&&rec.filter(v=>v==='success').length===1&&a.invalid===2
 case 'carousel':return a.slide===3&&b.slide===2

 case 'slider':return rec.at(-1)===83&&rec.length>=10&&rec.at(-1)>=80&&rec.at(-1)<=90&&Math.abs((a.roles[1][2]+0.5-a.roles[0][2])/a.roles[0][4]*100-rec.at(-1))<0.5
 case 'many':case 'switch':case 'checkbox':return (slug!=='many'||painted.filter(Boolean).length===10)&&result==='false,true'&&a.roles.filter(([k,v])=>k===(slug==='checkbox'?'checkbox':'switch')&&v==='true').length===(slug==='many'?10:1)
 case 'tabs':return result==='Month,Day'&&a.roles.find(([k])=>k==='radio')?.[1]==='true'
 case 'select8':case 'select40':case 'select80':return result==='2'&&a.text.includes('City 2')&&a.panel===Number(slug.slice(6))
 case 'bar':return rec.at(-1)==='Month'&&a.main[3]===62
 case 'cards':return a.y-b.y===1200
 case 'button':return result==='clicked'
 case 'sweep':return a.started&&result==='changed'&&a.overlays===0
 case 'gather':return a.started&&result==='ended'&&a.overlays===0
 }
}
const rounds=smoke?1:4
try{
 await sleep(500)
 if(servers.some(s=>s.exitCode!==null))throw Error('Port busy')
 for(const group of names.map(n=>[n])){
  for(let i=0;i<rounds;i++)for(const side of i%2?Object.keys(ports).reverse():Object.keys(ports)){
  const browser=await launch({flags:['--disable-extensions']})
  try{
   const system=await browser.send('SystemInfo.getInfo')
   const gpu=system.gpu.auxAttributes.glRenderer
   console.log(i,side,gpu)
   if(!gpu || /swiftshader|llvmpipe|basic render/i.test(gpu))throw Error('check GPU')
   for(const name of group){
    const id=name+'-'+i+side, file=dir+id+'.json'
    if(existsSync(file))throw Error('Use fresh output folder: '+file)
    try{
     const r=await sample(browser,{url:'http://127.0.0.1:'+ports[side],page:scenario(name),inject:[state.toString()],extra:'('+check+')()'})
     const m=measuresOf(r)
     const ok=valid(name,r,m)&&!r.dump.hidden
     writeFileSync(file,JSON.stringify({...r,gpu,ok,measures:m}))
     if(!ok) process.exitCode=1
     console.log(id,ok?'OK':'BAD',m['load.firstGlass'],m['motion.uploadMP'],m['motion.copyMP'],m['motion.gapP95'],m['motion.late'],ok?'':JSON.stringify([r.extra,r.log,r.errors]))
    }catch(e){console.error(id,e);process.exitCode=1}
   }
  }finally{await browser.close()}
  }
 }
}finally{servers.forEach(s=>s.kill())}
