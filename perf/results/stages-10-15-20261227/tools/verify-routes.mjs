// Recompute route timings and byte counts against the actual asset manifests.
// node verify-routes.mjs 14/slow 15/final-audit.json [--slow] [--pages=home] [--base=14/base-splits.json]
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {compare,median} from '../../../kit/stats.mjs'

const root=join(import.meta.dirname,'..')
const [which,inventory,...flags]=process.argv.slice(2)
assert.ok(which&&inventory)
const read=p=>JSON.parse(readFileSync(join(root,p),'utf8'))
const remote=flags.includes('--slow')
const list=(flags.find(s=>s.startsWith('--pages='))?.slice(8)??'components,home,button,select,changelog').split(',')
const expected=remote?{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750,connectionType:'cellular4g'}:null
const builds=read(which+'/builds.json')
const baseline=flags.find(s=>s.startsWith('--base='))?.slice(7)??'14/base-splits.json'
const audits=[read(baseline),read(inventory)]
const records=[],verdicts=[],pages={},times=[]
for(const slug of list) {
  const {rows,comparison}=read(which+'/'+slug+'.json')
  assert.deepEqual(rows.map(r=>[r.side,r.round]),[...('abbaabba')].map((s,i)=>[s,Math.floor(i/2)]))
  const bySide={a:[],b:[]}
  for(const r of rows){
    const index=r.side==='a'?0:1
    const audit=audits[index]
    const assets=builds[r.side]
    assert.ok(r.verification.ok)
    assert.deepEqual(r.viewport,[393,780,2])
    assert.deepEqual(r.errors,[])
    assert.deepEqual(r.network,expected)
    assert.ok(Number.isFinite(r.navigation.ttfb)&&(!expected||r.navigation.ttfb>=expected.latency*.8))
    times.push(r.navigation.ttfb)
    const m=r.metrics
    assert.ok(Object.values(m).every(Number.isFinite))
    assert.equal(m.requests,r.js.length)
    const seen=new Set()
    const sources=new Set(Object.values(audit.examples).map(v=>v.source))
    for(const [f,encoded,decoded] of [...r.js,...r.added]){
      assert.ok(assets['assets/'+f]&&encoded>0&&decoded===assets['assets/'+f][0],f)
      assert.ok(!seen.has(f),'Duplicate transfer '+f)
      seen.add(f)
    }
    assert.ok(seen.has(audit.entry),audit.entry)
    assert.ok(r.js.every(v=>!sources.has(v[0])),'Example source before request')
    if(slug==='button'||slug==='select'){
      const loaded=r.added.filter(v=>sources.has(v[0]))
      assert.equal(loaded.length,1)
      assert.equal(loaded[0][0],audit.examples[slug].source)
      assert.equal(m.addedBytes,r.added.reduce((n,v)=>n+v[1],0))
    }
    assert.equal(m.jsBytes,r.js.reduce((n,v)=>n+v[1],0))
    assert.equal(m.decoded,r.js.reduce((n,v)=>n+v[2],0))
    assert.equal(m.pageBytes,m.jsBytes+m.htmlBytes+m.cssBytes)
    bySide[r.side].push(m)
    records.push({slug,round:r.round+1,side:r.side,ttfb:r.navigation.ttfb,...m})
  }
  const recomputed=compare(bySide.a,bySide.b)
  assert.deepEqual(recomputed,comparison)
  for(const [metric,d] of Object.entries(recomputed)){
    assert.equal(d.n,4)
    verdicts.push({slug,metric,...d})
  }
  pages[slug]={count:rows.length,gains:[],losses:[]}
  for(const [k,d] of Object.entries(recomputed))if(d.verdict!=='same')pages[slug][d.verdict==='gain'?'gains':'losses'].push(k)
}
const summary={samples:records.length,network:expected,ttfbMedian:median(times),pages}
for(const [f,entries] of [['rounds',records],['verdicts',verdicts]]){
 const columns=[...new Set(entries.flatMap(row=>Object.keys(row)))]
 writeFileSync(join(root,which,f+'.csv'),[columns.join(','),...entries.map(r=>columns.map(k=>r[k]??'').join(','))].join('\n')+'\n')
}
writeFileSync(join(root,which,'validation.json'),JSON.stringify(summary,null,2)+'\n')
console.log(summary.samples,'valid route samples, TTFB median',summary.ttfbMedian)
