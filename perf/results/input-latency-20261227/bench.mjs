// Same production page and actions on both sides, including the localized messages.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { runOnce, measuresOf, nameOf } from '../../kit/measure.mjs'
import { compare } from '../../kit/stats.mjs'
const out=process.argv[2]
const urls={a:'http://127.0.0.1:5221',b:'http://127.0.0.1:5222'}
const press=['tap',{sel:'button[type=submit]'}]
const focus=['focus',{sel:'input[type=email]'}]
function trackEmail(){
  const info=window.emailStats={mounted:0,first:0,inputs:[],invalid:[],pills:[],copies:0,pixels:0,copyTime:0}
  let canvas
  const observer=new MutationObserver(()=>{
    const input=document.querySelector('.docs-primary input[type=email]')
    if(!input)return
    canvas=input.closest('[data-glass-host]').querySelector('canvas')
    info.mounted=performance.now()
    observer.disconnect()
    input.addEventListener('input',e=>info.inputs.push({t:e.timeStamp}))
    input.addEventListener('invalid',e=>info.invalid.push(e.timeStamp))
    const holder=input.closest('.glass-input-field').lastElementChild
    new MutationObserver(()=>{
      const text=holder.querySelector('span:last-child')?.textContent
      if(text!==info.pills.at(-1)?.text)info.pills.push({text,t:performance.now()})
    }).observe(holder,{childList:true,subtree:true,characterData:true})
  })
  observer.observe(document,{childList:true,subtree:true})
  const proto=CanvasRenderingContext2D.prototype
  const draw=proto.drawImage
  proto.drawImage=function(...args){
    if(!canvas || this.canvas!==canvas)return draw.apply(this,args)
    const before=performance.now()
    const value=draw.apply(this,args)
    const now=performance.now()
    if(!info.first)info.first=now
    if(window.__kit.win.name==='motion'){
      info.copies++
      info.pixels+=args.length===9?args[7]*args[8]:canvas.width*canvas.height
      info.copyTime+=now-before
      for(let i=info.inputs.length-1;i>=0&&info.inputs[i].draw==null;i--)info.inputs[i].draw=now-info.inputs[i].t
    }
    return value
  }
}
const page={
  slug:'input',path:'/components/input',settle:2800,after:2450,
  async prepare(tab) {
    await tab.evaluate(`(()=>{
      const field=document.querySelector('.docs-primary input[type=email]')
      emailStats.top=field.getBoundingClientRect().top
      emailStats.extraTop=document.querySelector('#examples .demo-stage').getBoundingClientRect().top
      const overlay=field.closest('.glass-input-field').lastElementChild
      const checks=window.checks={flags:[],messages:[],pills:[],submitted:0}
      // Avoid a native tooltip intercepting the next tap on the older build.
      field.addEventListener('invalid',e=>{
        e.preventDefault()
        checks.flags.push(field.validity.valueMissing?'missing':field.validity.typeMismatch?'mismatch':'other')
        checks.messages.push(field.validationMessage)
      })
      new MutationObserver(()=>{
        const text=overlay.querySelector('span:last-child')?.textContent
        if(text && text!==checks.pills.at(-1))checks.pills.push(text)
      }).observe(overlay,{subtree:true,childList:true,characterData:true})
      field.form.addEventListener('submit',()=>checks.submitted++)
    })()`)
  },
  steps:[press,['wait',600],focus,['type','me'],['wait',460],press,['wait',620],focus,['type','@a.co'],['wait',550],press],
}
const extra=`(()=>{
  const field=document.querySelector('.docs-primary input[type=email]')
  const ok=field.value==='me@a.co' && field.validity.valid && !!field.form.querySelector('[role=status]') &&
    checks.submitted===1 && checks.flags.join()==='missing,mismatch' &&
    checks.pills.includes('Enter your email') && checks.pills.includes('Check the email format') && !field.ariaInvalid &&
    !field.closest('.glass-input-field').lastElementChild.querySelector('span')
  const resources=performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.js')).map(r=>[r.name.split('/').pop(),r.encodedBodySize])
  return {ok,checks,emailStats,resources,path:location.pathname,state:{value:field.value}}
})()`
export function collect(row){
  const stats=row.extra.emailStats
  const measures=measuresOf(row)
  const win=row.dump.wins.find(w=>w.name==='motion')
  const stop=row.dump.wins.find(w=>w.name==='load').t1
  const {fcp,longtasks}=row.dump.vitals
  const round=n=>Math.round(n*1000)/1000
  const start=stats.inputs[0].t
  const finish=win.inputs.filter(e=>e.type==='pointerdown')[1].ts
  const gaps=win.frames.filter(f=>f.ts+f.gap>=start && f.ts+f.gap<finish).map(f=>f.gap)
  return {...measures, 'load.email':round(stats.mounted),'load.emailGlass':round(stats.first),
    'load.jsKB':round(row.extra.resources.reduce((s,[,b])=>s+b,0)/1000),'load.jsRequests':row.extra.resources.length,
    'load.blockingOverlap':longtasks.reduce((n,[t,d])=>n+Math.max(0,Math.min(t+d,stop)-Math.max(t+50,fcp)),0),
    'field.firstInputCopy':round(stats.inputs[0].draw),'field.pillDelay':round(stats.pills[0].t-stats.invalid[0]),
    'field.copies':stats.copies,'field.copyMP':round(stats.pixels/1e6),'field.copyMs':round(stats.copyTime),
    'field.editOver50':gaps.filter(v=>v>50).length,'field.editMax':round(Math.max(...gaps))}
}
async function run(){
const rounds=process.argv.includes('--pilot')?1:4
const runs={a:[],b:[]}
for(const side of ['a','b'])mkdirSync(join(out,side),{recursive:true})
for(let round=0;round<rounds;round++) for(const side of round%2?['b','a']:['a','b']){
  const row=await runOnce({url:urls[side],page,extra,dpr:2,cpu:6,inject:['('+trackEmail+')()']})
  const measures=collect(row)
  writeFileSync(join(out,side,nameOf(page,2,round)+'.json'),JSON.stringify({...row,measures}))
  console.log(round,side,row.extra.ok,JSON.stringify(row.extra.emailStats),row.errors,row.log)
  if(!row.extra.ok) throw new Error('Validation sequence failed')
  runs[side].push(measures)
}
const result={'input@2x':compare(runs.a,runs.b)}
writeFileSync(join(out,'ab.json'),JSON.stringify({urls,rounds,result},null,2)+'\n')
}
if(process.argv[1]?.endsWith('bench.mjs'))await run()

