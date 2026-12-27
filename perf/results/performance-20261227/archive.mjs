// Run before removing temporary builds. Keep raw data, not transient caches.
import { readFileSync, writeFileSync, readdirSync, mkdirSync,copyFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { spawnSync,execFileSync } from 'node:child_process'
import { gzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { join } from 'node:path'
const out=import.meta.dirname
const base=process.argv[2]||'perf/out/performance'
const cross=join(base,'cross')
const fixture=join(out,'fixture')
mkdirSync(fixture,{recursive:true})
for(const f of ['a.tsx','App.vue','b.js','page.css','build.mjs','bench.mjs','sample.mjs','inspect.mjs','shared.js','package-lock.json','package.json'])copyFileSync(join(cross,f),join(fixture,f))
const ids={a:'before',b:'after',c:'react',d:'final',e:'accepted',f:'release'}
const fingerprint={}
for(const [id,tag]of Object.entries(ids)){
  const dir=join(cross,'dist-'+id)
  const files=['index.html',...readdirSync(join(dir,'assets')).map(f=>'assets/'+f)]
  fingerprint[tag]=Object.fromEntries(files.map(f=>{
    const b=readFileSync(join(dir,f))
    return [f,[b.length,createHash('sha256').update(b).digest('hex')]]
  }))
}
writeFileSync(join(out,'artifacts.json'),JSON.stringify(fingerprint,null,2)+'\n')
const patchFiles=['engine.ts','GlassLayer.vue','controls/glass/runtime.ts','carousel-edges.ts','dom-snapshot.ts']
for(const variant of ['after','final','accepted','release']){
  let changes=''
  for(const file of patchFiles){
    const path='src/components/upstream/'+file
    const p=spawnSync('git',['diff','--no-index','--',base+'/before/'+path,base+'/'+variant+'/'+path],{encoding:'utf8'})
    assert.equal(p.status,1,p.stderr)
    changes+=p.stdout.replaceAll('a/'+base+'/before/','a/').replaceAll('b/'+base+'/'+variant+'/','b/')
    if(variant==='release')assert.ok(readFileSync(path).equals(readFileSync(join(base,variant,path))),path)
  }
  writeFileSync(join(out,variant+'.patch'),changes)
}
const all=['input','carousel','tabs','many','cards','slider']
const phases={baseline:['ca',all],improved:['ab',all],optimized:['ad',['input','carousel','many','cards']],submitted:['ae',['input']],adjusted:['af',['tabs']]}
for(const [phase,[order,scenes]]of Object.entries(phases)){
  const src=join(cross,phase),dest=join(out,phase)
  mkdirSync(dest,{recursive:true})
  const dataset={}
  for(const name of scenes)for(let i=0;i<4;i++)for(const side of order){
    const id=name+'-'+i+side+'.json'
    dataset[id]=JSON.parse(readFileSync(join(src,id)))
  }
  writeFileSync(join(dest,'samples.json.gz'),gzipSync(JSON.stringify(dataset)))
  execFileSync(process.execPath,[join(out,'compare.mjs'),dest,order,...scenes])
  const stats=JSON.parse(readFileSync(join(dest,'summary.json')))
  const lines=['# '+phase,'','每组各四对。单位与 perf/kit/measure.mjs 一致，时间为 ms，MP 为百万像素。gain 和 loss 表示数值下降和上升达到门槛，same 表示未过门槛。帧数、调用数和时间请分开解读。']
  for(const name of scenes){
    lines.push('','## '+name,'','|指标|'+order[0].toUpperCase()+'|'+order[1].toUpperCase()+'|差值|门槛|增加轮数|判定|','|---|---:|---:|---:|---:|---:|---|')
    for(const [key,v]of Object.entries(stats[name]))lines.push('|'+[key,v.a,v.b,v.delta,v.bar,v.up,v.verdict].join('|')+'|')
  }
  writeFileSync(join(dest,'metrics.md'),lines.join('\n')+'\n')
  console.log(phase,Object.keys(dataset).length,'valid')
}
