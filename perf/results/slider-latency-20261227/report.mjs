// Recompute the sample metrics before generating any tables.
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import {compare} from '../../kit/stats.mjs'
import assert from 'node:assert/strict'
const root=import.meta.dirname
const get=(path,gz=false)=>{
  const b=readFileSync(join(root,path+'.json'+(gz?'.gz':'')))
  return JSON.parse(gz?gunzipSync(b):b)
}
const scenarios={b:['solo','gpu'],c:['solo'],'site-c':['site'],d:['solo','gpu','gpu1','many'],'site-d':['site']}
const first=get('b/builds').a, site=get('site-c/builds').a
const groups=[['solo','独立 Slider'],['many','八个 Slider 联动'],['site','官网'],['gpu','GPU 计时 DPR 2'],['gpu1','GPU 计时 DPR 1']]
const out=['# 逐轮对照数据','','时间单位 ms，Us 后缀为微秒，MP 后缀为百万像素。以下使用同轮 A 与候选的中位数，↓ 表示达到下降门槛，↑ 表示达到上升门槛。计数的增减需结合工作量解读。GPU 计时单独运行。']
const n=v=>Number(v.toFixed(3))
let count=0
for(const [dir,names] of Object.entries(scenarios)){
 const base=dir.startsWith('site')?site:first
 assert.deepEqual(get(dir+'/builds').a,base)
 execFileSync(process.execPath,[join(root,'bench.mjs'),join(root,dir),...names,'--verify'],{stdio:'inherit'})
 const report=['# '+dir+' 逐项指标','','[构建清单](builds.json)']
 for(const name of names){
  const m=get(dir+'/'+name)
  const gpu=name.startsWith('gpu')
  const sets={a:[],b:[]}
  const rows=[]
  for(let round=0;round<4;round++)for(const side of round%2?'ba':'ab'){
   const id=name+'-'+round+side
   const raw=get(dir+'/'+id,true)
   const x=raw.extra
   const changes=x.changes??[]
   assert.ok(changes.every((v,i)=>i===0||v>=changes[i-1]))
   const moves=x.events.slice(1,-1)
   assert.equal(moves.length,24)
   assert.equal(x.value,name==='site'?83:85)
   const sorted=a=>a.sort((a,b)=>a-b)
   const med=a=>{const t=sorted(a);return (t[Math.floor(t.length/2)]+t[Math.floor((t.length-1)/2)])/2}
   const stats={
     moveToCopy:med(moves.map(e=>e.submitted-e.stamp)),
     captureToCopy:med(moves.map(e=>e.submitted-e.received)),
     targetMP:x.copies.reduce((s,c)=>s+c[2],0)/1e6,
     targetAvgMs:x.copies.reduce((s,c)=>s+c[1],0)/x.copies.length,
   }
   const motion=raw.dump.wins.find(w=>w.name==='motion')
   if(gpu){
    const ctx=x.gpu.ctx[0]
    const [w,h]=ctx.size.split('x').map(Number)
    let px=0
    for(const max of x.levels){
     assert.ok(max>=1&&max<=10)
     for(let k=1;k<=max;k++)px+=Math.max(1,w>>k)*Math.max(1,h>>k)
    }
    stats.requestedMipMP=px/1e6
    stats.gpuDrawMs=ctx.sums['motion drawArrays']
    stats.gpuMipMs=ctx.sums['motion generateMipmap']
    stats.gpuPatchMs=ctx.sums['motion texSubImage2D']??0
    stats.gpuSum=stats.gpuDrawMs+stats.gpuMipMs+stats.gpuPatchMs
   }
   sets[side].push(stats)
   count++
   rows.push('|['+id+']('+id+'.json.gz)|'+[moves.length,x.initial+' → '+x.value,stats.moveToCopy,stats.captureToCopy,x.copies.length,stats.targetMP,motion.n['gl.generateMipmap']??0,stats.requestedMipMP??'—',stats.gpuMipMs??'—'].map(v=>typeof v==='number'?n(v):v).join('|')+'|')
  }
  const totals=compare(sets.a,sets.b)
  for(const k of ['moveToCopy','captureToCopy','targetMP'])assert.deepEqual(totals[k],m[k])
  writeFileSync(join(root,dir,name+'-extra.json'),JSON.stringify(totals,null,2)+'\n')
  report.push('','## '+name,'','[计时结果]('+name+'.json) · [补充统计]('+name+'-extra.json)','','|原始记录|移动事件|数值|移动至复制|捕获至复制|目标复制次数|目标复制 MP|生成次数|请求层 MP|GPU 生成耗时|','|---|---:|---|---:|---:|---:|---:|---:|---:|---:|',...rows,
    '','|指标|A|候选|差值|变化门槛|上升轮数|下降轮数|判定|','|---|---:|---:|---:|---:|---:|---:|---|')
  for(const [key,s] of Object.entries({...m,...totals})){
   report.push('|'+[key,s.a,s.b,s.delta,s.bar,s.up,s.down,s.n===4?s.verdict:'insufficient'].join('|')+'|')
  }
 }
 writeFileSync(join(root,dir,'metrics.md'),report.join('\n')+'\n')
}
for(const [name,title] of groups){
 const dir=name==='site'?'site-d':'d'
 const m={...get(dir+'/'+name),...get(dir+'/'+name+'-extra')}
 out.push('','## ['+title+']('+dir+'/metrics.md#'+name+')','','|指标|基线|候选|差值|方向|','|---|---:|---:|---:|---|')
 const keys=name.startsWith('gpu')?
   ['motion.mips','levelMean','requestedMipMP','gpuMipMs','gpuDrawMs','gpuPatchMs','gpuSum','generateMipmapUs']:
   ['moveToCopy','moveP95','moveToCapture','captureToCopy','downToCopy','input.eventMax','motion.gapP99','activeP95','motion.scriptSum','motion.draws','motion.copies','motion.copyMP','motion.copyMs','targetMeanPx','targetMP','targetAvgMs','motion.mips','motion.mipMs','motion.uploadMP','motion.late']
 for(const key of keys){
   const s=m[key]
   assert.equal(s.n,4,key)
   out.push('|'+[key,s.a,s.b,s.delta,({same:'未过门槛',loss:'↑',gain:'↓'})[s.verdict]].join('|')+'|')
 }
}
writeFileSync(join(root,'metrics.md'),out.join('\n')+'\n')
console.log(count,'samples recomputed')
