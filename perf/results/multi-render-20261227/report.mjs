// Rebuild all tables from the recorded runs. Keep the first four
// candidates separate: even the paired reference has its own timing noise.
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {compare} from '../../kit/stats.mjs'
const root=import.meta.dirname
const data=(name,gz=false)=>{
  const file=readFileSync(join(root,name+'.json'+(gz?'.gz':'')))
  return JSON.parse(gz?gunzipSync(file):file)
}
const slider=join(root,'../slider-latency-20261227/bench.mjs')
const other=join(root,'bench.mjs')
const scenarios={many:'八个滑块联动',one:'单独拖动第八项',solo:'仅挂载一个滑块',switch:'八个开关联动',checkbox:'八个复选框联动',gpu:'联动滑块 GPU 查询'}
scenarios.cold='同时加载 30 个滑块'
const fields={
 '加载窗口':['load.fcp','load.longest','load.tbt','overlap','load.firstGlass','allReady','load.draws','load.mips','load.rawCopies','load.peerCopies','load.allCopyMs','load.rafMs'],
 '交互窗口':['moveToCopy','moveP95','moveToLastCopy','lastCopyP95','downToCopy','input.eventMax','motion.scriptSum','motion.mips','motion.uploadMP','motion.draws','motion.rawCopies','motion.peerCopies','motion.allCopies','motion.allCopyMP','motion.allCopyMs','motion.late','motion.gapP99','gpuMip','gpuDraw','gpuUpload','gpuSum']
}
const summary=['# 保留方案的四轮中位数','','↓ 和 ↑ 表示超过变化门槛的下降和上升。· 表示未过门槛，空白表示该组不采集。时间单位 ms，MP 为百万像素。次数增减与耗时分开解读。','', 'F 仅改变拖动时静止控件的高光更新顺序。两组多实例滑块拖动用 F 重新计时，其余场景与独立 GPU 查询保留 E 数据。']
let count=0
const readout={}
for(const id of ['b','c','d','e','f']){
 const folder=join(root,id)
 const cases=Object.keys(scenarios).filter(n=>existsSync(join(folder,n+'.json')))
 if(!cases.length&&process.argv.includes('--partial'))continue
 assert.deepEqual(data(id+'/builds').a,data('b/builds').a)
 const nExpected=['b','c'].includes(id)?1:id==='e'?7:id==='f'?2:6
 if(!process.argv.includes('--partial'))assert.equal(cases.length,nExpected)
 for(const tool of [slider,other]){
   const names=cases.filter(n=>(['many','solo'].includes(n)?slider:other)===tool)
   if(names.length)execFileSync(process.execPath,[tool,folder,...names,'--verify'],{stdio:'inherit'})
 }
 const lines=['# '+id.toUpperCase()+' 逐项结果','','[构建清单](builds.json) · [代码差异](changes.patch)','','时间单位 ms。表内 ↑ 轮数为候选值高于基线的配对数。方向按数值计算，需结合指标解读。']
 for(const name of cases){
  const pairs={a:[],b:[]},raw=[]
  for(let i=0;i<4;i++)for(const side of i%2?'ba':'ab'){
    const file=name+'-'+i+side
    const row=data(id+'/'+file,true)
    const w=row.dump.wins[0],m=row.dump.wins.find(v=>v.name==='motion')
    assert.equal(w.name,'load')
    const events=row.extra.events??row.extra.inputs
    assert.equal(events.length,name==='cold'?0:['switch','checkbox'].includes(name)?2:26)
    if(name!=='cold'&&row.extra.values.length)assert.equal(row.extra.changes.at(-1),85)
    const {fcp,longtasks}=row.dump.vitals
    const totals={overlap:longtasks.reduce((s,[t,d])=>s+Math.max(0,Math.min(w.t1,t+d)-Math.max(fcp,t)-50),0)}
    for(const x of [w,m]){
      const put=(k,v)=>totals[x.name+'.'+k]=v
      const total=key=>(x[key]['g2d.drawImageGL']??0)+(x[key]['g2d.drawImage']??0)
      put('allCopies',total('n'))
      put('allCopyMs',total('ms'))
      put('allCopyMP',total('px')/1e6)
      put('rawCopies',x.n['g2d.drawImageGL']??0)
      put('peerCopies',x.n['g2d.drawImage']??0)
      put('rafMs',x.ms['script.raf']??0)
      put('mips',x.n['gl.generateMipmap']??0)
    }
    assert.ok(totals['load.allCopies']>=(name==='solo'?1:name==='cold'?30:8))
    pairs[side].push(totals)
    count++
    const tbt=longtasks.filter(([t])=>t>=fcp&&t<w.t1).reduce((s,[,d])=>s+Math.max(0,d-50),0)
    raw.push('|['+file+']('+file+'.json.gz)|'+[fcp,tbt,+row.dump.first.glass.toFixed(2),w.n['gl.drawArrays'],totals['load.peerCopies'],m.n['gl.drawArrays'],totals['motion.mips'],totals['motion.allCopies'],+totals['motion.allCopyMs'].toFixed(2)].join('|')+'|')
  }
  const extra=compare(pairs.a,pairs.b)
  if(name==='cold')for(const key in extra)if(key.startsWith('motion.'))delete extra[key]
  const m=data(id+'/'+name)
  if(name!=='cold')assert.deepEqual(extra['motion.mips'],m['motion.mips'])
  writeFileSync(join(folder,name+'-extra.json'),JSON.stringify(extra,null,2)+'\n')
  const all={...m,...extra}
  if(id==='e'||id==='f')readout[name]=all
  lines.push('','## '+name,'','[计时]('+name+'.json) · [合计]('+name+'-extra.json)','','|样本|FCP|加载阻塞|首个玻璃|加载 GL 绘制|加载同伴复制|交互 GL 绘制|交互 mip 次数|两种复制合计|复制耗时|','|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|',...raw,'','|指标|基线|候选|差值|门槛|↑ 轮数|↓ 轮数|判定|','|---|---:|---:|---:|---:|---:|---:|---|')
  for(const [k,v] of Object.entries(all))lines.push('|'+[k,v.a,v.b,v.delta,v.bar,v.up,v.down,v.n===4?v.verdict:'insufficient'].join('|')+'|')
 }
 writeFileSync(join(folder,'metrics.md'),lines.join('\n')+'\n')
}
if(!process.argv.includes('--partial')){
 for(const [title,keys] of Object.entries(fields)){
   const groups=Object.keys(scenarios)
   summary.push('','## '+title,'','|指标|'+groups.map(n=>'['+scenarios[n]+']('+(['many','one'].includes(n)?'f':'e')+'/metrics.md#'+n+')').join('|')+'|','|---|'+'---:|'.repeat(groups.length))
   for(const key of keys){
     const cells=groups.map(n=>{
       const s=readout[n][key]
       if(!s||s.n!==4)return ''
       return s.a+' → '+s.b+' '+({gain:'↓',loss:'↑',same:'·'})[s.verdict]
     })
     summary.push('|'+key+'|'+cells.join('|')+'|')
   }
 }
 writeFileSync(join(root,'metrics.md'),summary.join('\n')+'\n')
}
console.log(count,'valid, recomputed')
