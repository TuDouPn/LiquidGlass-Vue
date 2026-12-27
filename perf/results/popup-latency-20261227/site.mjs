import { runOnce,measuresOf } from '../../kit/measure.mjs'
import { compare } from '../../kit/stats.mjs'
import { endStateExpression } from '../../kit/outcomes.mjs'
import { pageOf } from '../../kit/pages.mjs'
import { observe } from './bench.mjs'
import { gzipSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const folder=process.argv[2]
mkdirSync(folder,{recursive:true})
for(const slug of process.argv.length>3?process.argv.slice(3):['select','menu']){
 const page={...pageOf(slug)}
 page.steps=page.steps.map(step=>step[0]==='wait'?['wait',4200]:step)
 const extra='({outcome:('+endStateExpression(page)+'),times:window.times})'
 const sets={a:[],b:[]}
 for(let i=0;i<4;i++)for(const side of i%2?'ba':'ab'){
   const url=side==='a'?'http://127.0.0.1:5221':'http://127.0.0.1:5222'
   const row=await runOnce({url,page,dpr:2,cpu:6,extra,inject:['('+observe+')()']})
   const m=measuresOf(row)
   const {outcome,times}=row.extra
   for(const key of ['dom','click','text','unlock','glass'])if(times[key])m['open.'+key]=times[key]
   const w=row.dump.wins.find(w=>w.name==='motion')
   const end=w.inputs.filter(e=>e.type==='pointerdown'||e.type==='keydown')[1]?.ts
   const frames=w.frames.filter(f=>f.ts+f.gap>=times.start&&f.ts<end)
   m['open.maxGap']=Math.max(...frames.map(f=>f.gap))
   m['open.over50']=frames.filter(f=>f.gap>50).length
   const ok=outcome.ok && times.text>0 && times.unlock>=times.text && times.glass>0 && times.glass<end-times.start &&
    !row.dump.hidden&&row.dump.contexts.length&&row.dump.contexts.every(c=>c.state==='live')&&row.log.length+row.errors.length===0
   writeFileSync(join(folder,slug+'-'+i+side+'.json.gz'),gzipSync(JSON.stringify({...row,side,round:i,ok,measures:m})))
   console.log(slug,i,side,ok?'OK':'BAD',times.dom,times.text,times.glass,times.unlock,m['open.maxGap'],m['input.eventMax'],ok?'':JSON.stringify([outcome,row.errors,row.log]))
   assert.ok(ok)
   sets[side].push(m)
 }
 writeFileSync(join(folder,slug+'.json'),JSON.stringify(compare(sets.a,sets.b),null,2)+'\n')
}
