// Recheck four-round perf:ab data, including runs missed by the aggregate and
// measures for which only some pairs had a value. No writes to budget.json.
// node .../verify-ab.mjs <input> <report> [--archive] [--all]
import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync, gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { median, compare } from '../../../kit/stats.mjs'
import { measuresOf } from '../../../kit/measure.mjs'
import { PAGES, pagesOf } from '../../../kit/pages.mjs'
import { catalogEntry } from '../../../kit/catalog-entry.mjs'

const [input, out, ...args] = process.argv.slice(2)
assert.ok(input && out)
const archive = args.includes('--archive')
const file = f=>join(input,f)
const read = p=>JSON.parse(readFileSync(file(p),'utf8'))
const write = (f,obj)=>writeFileSync(join(out,f),JSON.stringify(obj,null,2)+'\n')
mkdirSync(out,{recursive:true})
const budgetData = readFileSync('perf/budget.json')
const limits = JSON.parse(budgetData).pages
const {rounds, urls, result} = read('ab.json')
assert.equal(rounds,4)
const extra=pagesOf('tab-bar,thinking-orbs,swipe-list,sheet-open,sheet-drag,sheet-close,home-to-catalog,changelog',[catalogEntry])
assert.ok(!(args.includes('--all')&&args.includes('--extra')),'Check the two groups separately')
const required = args.includes('--all') ? Object.keys(limits) : args.includes('--extra') ? extra.map(p=>p.slug+'@2x') : []
const missing = required.filter(key=>!result[key])
if(required.length)assert.ok(Object.keys(result).every(k=>required.includes(k)),'Unexpected scenario')
const noPointer = new Set(['card','badge','search','components','changelog'])
const expectsOutcome = new Set([...PAGES,...extra].filter(p=>p.verify).map(p=>p.slug))
const ledger=[], measurements=[], decisions=[], differences=[], issues=[], incomplete=[]
const budget = { file:'perf/budget.json', sha256:createHash('sha256').update(budgetData).digest('hex'), pages:{},over:{a:[],b:[]},missing }
// These are the four HELD fields of perf/kit/budget.mjs. Use the paired
// samples directly so the two checks describe the same builds and the same run.
const fields = { pictures:['load.dd','motion.dd'], uploads:['load.uploads','motion.uploads'], contexts:['ctx.live'], lateFrames:['motion.late'] }
for(const [key,reported] of Object.entries(result)){
  const group={a:[],b:[]}
  for(let i=0;i<rounds;i++)for(const side of i%2?'ba':'ab'){
    const name=key+'-'+String(i).padStart(2,'0')+'.json'
    const location=join(side,name)
    const raw=existsSync(file(location))?readFileSync(file(location)):existsSync(file(location+'.gz'))?gunzipSync(readFileSync(file(location+'.gz'))):null
    if(!raw){issues.push([location,'missing']);continue}
    if(archive){
      mkdirSync(join(out,side),{recursive:true})
      writeFileSync(join(out,location+'.gz'),gzipSync(raw))
    }
    const row=JSON.parse(raw)
    const {page,cpu,dpr,url,dump,log,errors,measures:m}=row
    const verification=row.verification??(args.includes('--outcomes') ? row.extra : null)
    const ms = JSON.parse(JSON.stringify(measuresOf(row)))
    assert.deepEqual(ms,m,location+' derived metrics')
    const w=dump.wins.find(w=>w.name==='motion')
    const problems=[]
    if(cpu!==6||dpr!==2||dump.dpr!==dpr||page+'@'+dpr+'x'!==key||url!==urls[side])problems.push('profile')
    if(dump.hidden)problems.push('hidden')
    if(log.length)problems.push(...log)
    if(errors.length)problems.push(...errors)
    if(verification && verification.ok!==true)problems.push(verification)
    if((expectsOutcome.has(page)||args.includes('--outcomes'))&&!verification)problems.push('missing outcome check')
    if(expectsOutcome.has(page)&&!row.verification)problems.push('missing built-in outcome check')
    if(args.includes('--outcomes')&&!expectsOutcome.has(page)&&row.extra?.slug!==page)problems.push('wrong outcome check')
    if(args.includes('--screen')&&dump.viewport?.screen?.join('x')!=='393x780')problems.push('device screen')
    // A completed one-shot transition can have been collected by this point.
    // The kit uses WeakRef. Report these apart from a live object with a lost GL context.
    const collected=dump.contexts.filter(c=>c.state==='collected').length
    const textPage=page==='changelog'&&verification?.ok&&verification.canvases===0&&
      verification.documentCanvases===0&&dump.contexts.length===0
    if(!m['motion.frames']||(!textPage&&!m['ctx.live'])||dump.contexts.some(c=>!['live','collected'].includes(c.state)))problems.push('no frames or lost context')
    if(args.includes('--outcomes')&&page==='components'&&!(dump.viewport.finalY>dump.viewport.centeredY+200))
      problems.push('catalog did not move')
    const e=w.inputs.filter(e=>e.type==='pointerdown'||e.type==='keydown')
    if(!noPointer.has(page)&&!e.length)problems.push('missing input')
    if(args.includes('--outcomes')||args.includes('--extra')){
      const steps=[...PAGES,...extra].find(p=>p.slug===page)?.steps??[]
      const taps=steps.filter(([kind])=>kind==='tap'||kind==='drag').length
      const keys=steps.filter(([kind])=>kind==='key'||kind==='type').length
      if(e.filter(i=>i.type==='pointerdown').length<taps||e.filter(i=>i.type==='keydown').length<keys)
        problems.push('incomplete inputs')
    }
    if(!w.frames.every(f=>Number.isFinite(f.gap)&&f.gap>=0))problems.push('invalid frame interval')
    if(problems.length)issues.push([location,...problems])
    ledger.push({name,side,i,cpu,dpr,inputs:e.length,frames:m['motion.frames'],draws:m['motion.draws'],contexts:m['ctx.live'],collected,
      firstGlass:m['load.firstGlass'],toDraw:m['input.toDraw'],toFrame:m['input.toFrame'],verification,logs:log.length,errors:errors.length,
      viewport:dump.viewport,ok:!problems.length})
    group[side].push(m)
    measurements.push({key,side,round:i+1,...m})
  }
  if(group.a.length!==rounds||group.b.length!==rounds)continue
  const computed=compare(group.a,group.b)
  // Match JSON storage (including rounded -0), as for the per-trial values.
  assert.deepEqual(JSON.parse(JSON.stringify(computed)),reported,key+' statistics')
  for(const [metric,v] of Object.entries(computed)){
    const item={key,metric,...v}
    decisions.push(item)
    if(v.n!==rounds)incomplete.push(item)
    if(v.verdict!=='same'&&v.n===rounds)differences.push(item)
  }
  if(limits[key]){
    const page=budget.pages[key]={}
    for(const [name,keys] of Object.entries(fields)){
      const field=page[name]={limit:limits[key][name]}
      for(const side of ['a','b']){
        const samples=group[side].map(m=>keys.reduce((n,k)=>n+(m[k]??0),0))
        field[side]=median(samples)
        if(field[side]>field.limit)budget.over[side].push({key,name,value:field[side],limit:field.limit})
      }
    }
  }
}
function csv(name,rows){
  const columns=Array.from(new Set(rows.flatMap(row=>Object.keys(row))))
  writeFileSync(join(out,name),[columns.join(','), ...rows.map(r=>columns.map(k=>r[k]??'').join(','))].join('\n')+'\n')
}
if(archive)for(const f of ['ab.json','builds.json'])if(existsSync(file(f)))writeFileSync(join(out,f),readFileSync(file(f)))
csv('rounds.csv',measurements)
csv('metrics.csv',decisions)
csv('changes.csv',differences)
write('budget.json',budget)
const summary={pages:Object.keys(result).length,rounds,total:ledger.length,issues:issues.length,missing:missing.length,
  warningsAndErrors:ledger.reduce((n,r)=>n+r.errors+r.logs,0),partial:incomplete.length,collected:ledger.reduce((n,r)=>n+r.collected,0),
  verifiedPages:Object.keys(budget.pages).length,overA:budget.over.a.length,overB:budget.over.b.length,
  lower:differences.filter(d=>d.verdict==='gain').length,higher:differences.filter(d=>d.verdict==='loss').length}
const coverage={}
for(const side of ['a','b']){
  const sub=ledger.filter(row=>row.side===side)
  const names=filter=>sub.filter(filter).map(row=>row.name)
  coverage[side]={outcomes:sub.filter(row=>row.verification?.ok).length,frames:sub.reduce((n,row)=>n+row.frames,0),
    missingInputTimes:names(row=>row.inputs&&(!Number.isFinite(row.toDraw)||!Number.isFinite(row.toFrame))),
    noDraws:names(row=>!row.draws),withoutViewport:names(row=>!row.viewport),
    overflow:names(row=>row.viewport&&(row.viewport.inner.join('x')!=='393x780'||row.viewport.scrollWidth>393))}
}
write('validation.json',{summary,issues,missing,incomplete,coverage,ledger})
console.log(summary)
if(issues.length||missing.length){console.log(issues.slice(0,4),missing);process.exitCode=1}
