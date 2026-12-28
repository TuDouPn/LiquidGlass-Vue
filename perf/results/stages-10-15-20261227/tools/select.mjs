// Same Vue fixture and checks as the three-way test, with one Chrome per sample.
import {launch,sample} from './cross-sample.mjs'
import {measuresOf} from '../../../kit/measure.mjs'
import {pageOf} from '../../../kit/pages.mjs'
import {compare} from '../../../kit/stats.mjs'
import {writeFileSync,existsSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const [out,...names]=process.argv.slice(2)
const urls={a:'http://127.0.0.1:5221',b:'http://127.0.0.1:5222'}
if(!names.length)names.push('select8','select40','select80')
function state(){
 const kind=document.querySelector('main').className
 const all=s=>Array.from(document.querySelectorAll(s))
 const rect=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(v=>+v.toFixed(2))}
 return {kind,viewport:[innerWidth,innerHeight,devicePixelRatio],y:scrollY,main:rect(document.querySelector('main')),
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
 if(slug==='bar')steps=[['drag',{sel:'main',page:true},[.17,.5],[.83,-1.1],18,20]]
 if(slug==='cards')steps=[] // sample.mjs drives a fixed scroll distance.
 if(slug==='gather'||slug==='sweep')steps=[['tap',{sel:'button'}]]
 return {slug,path:'/components/'+slug,steps,after:slug==='sweep'?6300:slug==='gather'?2200:1200,
 prepare:async tab=>{await tab.evaluate('window.before=state()')}}
}
function valid(slug,r,m){
 const {before:b,after:a,painted}=r.extra
 const rec=a.history, result=rec.join()
 const effects=['sweep','gather'].includes(slug)
 if(b.viewport.join()!=='393,780,2'||a.viewport.join()!=='393,780,2'||r.log.length||r.errors.length||!m['ctx.live']||!m['motion.draws']||!m['motion.frames']||r.dump.contexts.some(c=>c.state==='lost'))return false
 if(!effects&&(!painted.some(Boolean)||!m['load.firstGlass']||!m['motion.copies']))return false
 switch(slug){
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

for(const slug of names){
  const runs={a:[],b:[]}
  for(let round=1;round<=4;round++)for(const side of round%2?'ab':'ba'){
    const file=join(out,slug+'-'+round+side+'.json.gz')
    assert.ok(!existsSync(file),'Use a fresh folder')
    const browser=await launch({flags:['--disable-extensions']})
    try{
      const gpu=(await browser.send('SystemInfo.getInfo')).gpu.auxAttributes.glRenderer
      assert.ok(gpu&&!/swiftshader|llvmpipe|basic render/i.test(gpu))
      const row=await sample(browser,{url:urls[side],page:scenario(slug),inject:[state.toString()],extra:'('+check+')()'})
      const m=measuresOf(row)
      const ok=valid(slug,row,m)&&!row.dump.hidden
      writeFileSync(file,gzipSync(JSON.stringify({...row,gpu,round,side,ok,measures:m})))
      assert.ok(ok,'Invalid '+file)
      runs[side].push(m)
      console.log(slug,round,side,m['motion.gapP95'],m['motion.gapP99'],m['motion.gapMax'],m['motion.copies'])
    }finally{await browser.close()}
  }
  writeFileSync(join(out,slug+'.json'),JSON.stringify({runs,comparison:compare(runs.a,runs.b)},null,2)+'\n')
}
