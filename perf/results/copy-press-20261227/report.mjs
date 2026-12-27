// Verify original per-run dumps before combining GL and 2D copy costs.
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {compare} from '../../kit/stats.mjs'

const root=import.meta.dirname
const record=(file,gz=false)=>{
 const bytes=readFileSync(join(root,file+'.json'+(gz?'.gz':'')))
 return JSON.parse(gz?gunzipSync(bytes):bytes)
}
const bench=join(root,'../multi-render-20261227/bench.mjs'),press=join(root,'press.mjs'),legacy=join(root,'../slider-latency-20261227/bench.mjs')
const ref=record('../canvas-start-20261227/f/builds').b
const phases={
 b:['solo','switch','checkbox'],e:['solo','one','many','switch','checkbox','gpu'],'site-e':['site'],
 f:['solo'],h:['switch','checkbox','gpu','solo'],i:['gpu','switch','checkbox','solo','one','many'],'site-i':['site'],j:['gpu','many','one','switch','checkbox','solo'],'site-j':['site'],k:['solo']
}
const partial=process.argv.includes('--partial')
const all={}
let count=0
for(const [id,names] of Object.entries(phases)){
 const folder=join(root,id)
 const scenes=names.filter(name=>!partial||existsSync(join(folder,name+'.json')))
 if(!scenes.length)continue
 const tool=n=>['switch','checkbox','gpu'].includes(n)?bench:id==='b'?legacy:press
 assert.deepEqual(record(id+'/builds').a,id.startsWith('site-')?record('site-e/builds').a:ref)
 for(const script of new Set(scenes.map(tool)))execFileSync(process.execPath,[script,folder,...scenes.filter(n=>tool(n)===script),'--verify'],{stdio:'inherit'})
 const lines=['# '+id.toUpperCase()+' · 四轮数据','','[构建清单](builds.json)','','单位为 ms。MP 为百万像素，Us 为微秒。次数一律按数值升降判断，需结合总工作量解读。']
 for(const name of scenes){
   const pairs={a:[],b:[]},rows=[]
   for(let i=0;i<4;i++)for(const side of i%2?'ba':'ab'){
     const file=name+'-'+i+side
     const row=record(id+'/'+file,true)
     const w=row.dump.wins.find(x=>x.name==='motion')
     const stats={}
     const c=side==='b'&&['b','e'].includes(id)
     if(!id.startsWith('site-'))assert.equal(row.dump.contexts[0].got.desynchronized,c)
     const events=row.extra.events??row.extra.inputs
     assert.equal(events.length,['switch','checkbox'].includes(name)?2:26)
     if(name!=='site'&&events.length===26)assert.equal(row.extra.values?.at(name==='one'?-1:0)??row.extra.value,85)
     for(const [field,label,unit] of [['n','Count',1],['ms','Ms',1],['px','MP',1e6]]){
       const gl=w[field]['g2d.drawImageGL']??0,peer=w[field]['g2d.drawImage']??0
       stats['glCopy'+label]=gl/unit
       stats['otherCopy'+label]=peer/unit
       stats['totalCopy'+label]=(gl+peer)/unit
     }
     if (id==='j'||id==='site-j') {
       for (const f of w.frames) {
         assert.ok((f.n['g2d.transferGL']??0)<=2)
         assert.ok((f.px['g2d.transferGL']??0)<=512*1024)
       }
     }
     stats.bitmapCount=w.n['g2d.transferGL']??0
     assert.equal(stats.bitmapCount,w.n['g2d.closeGL']??0)
     stats.bitmapMP=(w.px['g2d.transferGL']??0)/1e6
     stats.transferMs=w.ms['g2d.transferGL']??0
     stats.closeMs=w.ms['g2d.closeGL']??0
     stats.totalCopyMs+=stats.transferMs+stats.closeMs
     if(['h','i','site-i','j','site-j','k'].includes(id)&&side==='b')assert.ok(stats.bitmapCount>0)
     stats.averageCopyUs=1000*stats.totalCopyMs/stats.totalCopyCount
     stats.meanPixels=stats.totalCopyMP*1e6/stats.totalCopyCount
     const downEntry=row.dump.vitals.events.find(([event])=>event==='pointerdown')
     if(downEntry){
       stats.pressProcessing=downEntry[3]
       stats.pressDuration=downEntry[4]
     }
     const timing=row.extra.first
     const fmt=x=>Number.isFinite(x)?Number(x.toFixed(3)):'—'
     const down=timing?timing.copy-timing.stamp:row.extra.events?events[0].submitted-events[0].stamp:events[0].end-events[0].t
     rows.push('|['+file+']('+file+'.json.gz)|'+[stats.glCopyCount,stats.otherCopyCount,stats.transferMs,stats.glCopyMs,stats.closeMs,stats.otherCopyMs,stats.totalCopyMs,stats.averageCopyUs,down,w.inputs[0].toFrame,timing?.callback-timing?.stamp,timing?.bubbled-timing?.received].map(fmt).join('|')+'|')
     pairs[side].push(stats)
     count++
   }
   const extra=compare(pairs.a,pairs.b)
   writeFileSync(join(folder,name+'-extra.json'),JSON.stringify(extra,null,2)+'\n')
   const combined=all[id+'/'+name]={...record(id+'/'+name),...extra}
   lines.push('','## '+name,'','[基础统计]('+name+'.json) · [复制统计]('+name+'-extra.json)','','|原始样本|GL 次数|其他次数|位图生成|GL 到 2D|位图关闭|其他复制|合计|单次 µs|按下到复制|帧时间戳|回调实际执行|事件派发|','|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|',...rows,
     '','|指标|A|候选|差值|门槛|下降轮数|上升轮数|判定|','|---|---:|---:|---:|---:|---:|---:|---|')
   for(const [k,s] of Object.entries(combined))lines.push('|'+[k,s.a,s.b,s.delta,s.bar,s.down,s.up,s.n===4?s.verdict:'insufficient'].join('|')+'|')
 }
 writeFileSync(join(folder,'metrics.md'),lines.join('\n')+'\n')
}
console.log(count,'samples recomputed')
if(!partial){
 const table=['# A/B 各项指标','','时间单位 ms。Us 表示微秒，MP 为百万像素。↓ 或 ↑ 表示数值下降或上升且达到门槛，· 表示未过门槛。空白表示未测量。']
 const groups=[
  ['复制开销',['j/switch','j/checkbox','j/solo','j/one','j/many','site-j/site'],['totalCopyMs','transferMs','closeMs','bitmapCount','bitmapMP','glCopyMs','otherCopyMs','totalCopyCount','totalCopyMP','averageCopyUs','motion.scriptSum','motion.gapP99','motion.uploadMs','motion.mips','motion.draws','input.eventMax']],
  ['输入反馈',['j/solo','j/one','j/many','site-j/site','f/solo','k/solo'],['dispatchMs','pressProcessing','pressDuration','input.toFrame','downToCopy','downToLastCopy','receivedToCopy','downToCallback','moveToCopy','moveP95','moveToLastCopy','lastCopyP95']],
  ['独立 GPU 计时',['h/gpu','i/gpu','j/gpu'],['gpuDraw','gpuUpload','gpuMip','gpuSum','motion.uploadMP','motion.draws','totalCopyMs','motion.scriptSum']]
 ]
 for(const [title,ids,keys]of groups){
   table.push('','## '+title,'','|指标|'+ids.map(id=>'['+id+']('+id.replace('/','/metrics.md#')+')').join('|')+'|','|---|'+'---:|'.repeat(ids.length))
   for(const key of keys)table.push('|'+key+'|'+ids.map(id=>{
     const s=all[id][key]
     return s?.n===4?s.a+' → '+s.b+' '+({same:'·',gain:'↓',loss:'↑'})[s.verdict]:''
   }).join('|')+'|')
 }
 writeFileSync(join(root,'metrics.md'),table.join('\n')+'\n')
}
