// Run after the timing jobs. Re-read each raw record, including all copies.
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import {compare} from '../../kit/stats.mjs'
import assert from 'node:assert/strict'
const root=import.meta.dirname
const data=(path,gz=false)=>{
 const b=readFileSync(join(root,path+'.json'+(gz?'.gz':'')))
 return JSON.parse(gz?gunzipSync(b):b)
}
const ref=data('../multi-render-20261227/f/builds').b
const labelled=data('labelled-e/builds').a
const partial=process.argv.includes('--partial')
const sliders=join(root,'../slider-latency-20261227/bench.mjs')
const controls=join(root,'../multi-render-20261227/bench.mjs')
const versions={b:['cold'],c:['switch','checkbox','cold'],d:['cold','switch','checkbox'],e:['cold','switch','checkbox'],'labelled-e':['cold'],f:['switch','checkbox','cold','many','solo'],'labelled-f':['cold']}
const results={}
let count=0
for(const [dir,all] of Object.entries(versions)){
 const names=partial?all.filter(name=>existsSync(join(root,dir,name+'.json'))):all
 if(!names.length)continue
 const hasLabels=dir.startsWith('labelled')
 assert.deepEqual(data(dir+'/builds').a,hasLabels?labelled:ref)
 for(const tool of [controls,sliders]){
  const select=names.filter(n=>(['many','solo'].includes(n)?sliders:controls)===tool)
  if(select.length)execFileSync(process.execPath,[tool,join(root,dir),...select,'--verify'],{stdio:'inherit'})
 }
 const lines=['# '+dir+' · 逐轮结果','','[构建清单](builds.json)','','单位为 ms，MP 为百万像素。判定只按数值增减，次数与耗时的含义需分别解读。']
 for(const name of names){
  const both={a:[],b:[]}
  const raw=[]
  const cold=name==='cold'
  for(let i=0;i<4;i++)for(const side of i%2?'ba':'ab'){
   const file=name+'-'+i+side
   const row=data(dir+'/'+file,true)
   const load=row.dump.wins.find(w=>w.name==='load')
   const motion=row.dump.wins.find(w=>w.name==='motion')
   const {fcp,longtasks}=row.dump.vitals
   const stats={overlap:longtasks.reduce((s,[t,d])=>s+Math.max(0,Math.min(t+d,load.t1)-Math.max(t,fcp)-50),0)}
   const tbt=longtasks.reduce((s,[t,d])=>s+(t>=fcp&&t<load.t1?Math.max(0,d-50):0),0)
   const longest=Math.max(0,...longtasks.filter(([t])=>t<load.t1).map(([,d])=>d))
   if(row.extra.events){
    assert.equal(row.extra.events.length,26)
    assert.equal(row.extra.value,85)
   }
   for(const w of cold?[load]:[load,motion]){
    const put=(k,v)=>stats[w.name+'.'+k]=v
    for(const [field,suffix,unit]of [['n','Count',1],['ms','Ms',1],['px','MP',1e6]]){
      const direct=w[field]['g2d.drawImageGL']??0
      const peer=w[field]['g2d.drawImage']??0
      put('peer'+suffix,peer/unit)
      put('allCopy'+suffix,(direct+peer)/unit)
      if(field==='ms')put('directMs',direct)
    }
    put('meanPixels',stats[w.name+'.allCopyMP']*1e6/stats[w.name+'.allCopyCount'])
    put('meanCopyUs',1000*stats[w.name+'.allCopyMs']/stats[w.name+'.allCopyCount'])
    put('rafMs',w.ms['script.raf']??0)
   }
   assert.ok(stats['load.allCopyCount']>=(cold?30:name==='solo'?1:8))
   both[side].push(stats)
   count++
   const fmt=v=>Number.isFinite(v)?Number(v.toFixed(3)):'—'
   raw.push('|['+file+']('+file+'.json.gz)|'+[longest,tbt,fcp,row.dump.first.glass,row.extra.initial instanceof Array?Math.max(...row.extra.initial):null,
    stats['motion.allCopyCount'],stats['motion.allCopyMP'],stats['motion.directMs'],stats['motion.peerMs'],stats['motion.allCopyMs']].map(fmt).join('|')+'|')
  }
  const extra=compare(both.a,both.b)
  writeFileSync(join(root,dir,name+'-extra.json'),JSON.stringify(extra,null,2)+'\n')
  const merged={...data(dir+'/'+name),...extra}
  if(dir==='f'||dir==='labelled-f')results[hasLabels?'labelled':name]=merged
  lines.push('','## '+name,'','[基础统计]('+name+'.json) · [两条复制路径合计]('+name+'-extra.json)','','|原始数据|加载最长任务|加载阻塞|FCP|首个玻璃|最后一个画布提交|交互复制次数|交互复制 MP|GL 到 2D|2D 到 2D|总复制耗时|','|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|',...raw,
    '','|指标|A|候选|差值|门槛|上升轮数|下降轮数|判定|','|---|---:|---:|---:|---:|---:|---:|---|')
  for(const [k,s]of Object.entries(merged))lines.push('|'+[k,s.a,s.b,s.delta,s.bar,s.up,s.down,s.n===4?s.verdict:'insufficient'].join('|')+'|')
 }
 writeFileSync(join(root,dir,'metrics.md'),lines.join('\n')+'\n')
}
console.log(count,'samples verified')
if(!partial){
 const lines=['# A 与 F 的四轮对照','','时间单位 ms，Us 后缀为微秒，MP 为百万像素。↑ 和 ↓ 代表超过判定门槛的上升和下降，· 表示未过门槛。计数需结合业务解读。']
 const names={switch:'8 个开关',checkbox:'8 个复选框',cold:'30 个滑块',labelled:'30 个带标签滑块',many:'8 个联动滑块',solo:'单个滑块'}
 for(const [section,keys,ids] of [
   ['加载窗口',['load.fcp','load.longest','load.tbt','overlap','load.firstGlass','allReady','load.rafMs','load.allCopyMs'],Object.keys(names)],
   ['交互窗口',['motion.allCopyCount','motion.allCopyMP','motion.meanPixels','motion.directMs','motion.peerMs','motion.allCopyMs','motion.meanCopyUs','motion.draws','motion.uploadMP','motion.rafMs','input.eventMax','downToCopy','moveToCopy','moveP95','motion.late','motion.gapP99'],['switch','checkbox','many','solo']]]){
    lines.push('','## '+section,'','|指标|'+ids.map(i=>'['+names[i]+']('+(i==='labelled'?'labelled-f/metrics.md#cold':'f/metrics.md#'+i)+')').join('|')+'|','|---|'+'---:|'.repeat(ids.length))
    for(const key of keys)lines.push('|'+key+'|'+ids.map(i=>{const v=results[i][key];return v?.n===4?v.a+' → '+v.b+' '+({same:'·',gain:'↓',loss:'↑'})[v.verdict]:''}).join('|')+'|')
 }
 writeFileSync(join(root,'metrics.md'),lines.join('\n')+'\n')
}
