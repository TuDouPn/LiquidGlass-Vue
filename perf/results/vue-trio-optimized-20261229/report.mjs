import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import { compare, median, quantile, round } from '../../kit/stats.mjs'
const root='perf/out/trio-1229/cross/'
const labels={slider:'单滑块',sliders:'八滑块拖第一项',last:'八滑块拖第八项',button:'按钮',many:'十开关联动',switch:'开关',checks:'八复选框联动',checkbox:'复选框',tabs:'分段切换',bar:'底部导航',select8:'8 项选择框',select40:'40 项选择框',select80:'80 项选择框',cards:'24 张卡片滚动',badge:'动态徽章',gather:'聚合转场',sweep:'扫光转场',gpu:'GPU 专项'}
const data={},rows=[],outcomes=[],validation={total:0,sliderMoves:0,renderers:new Set()}
const partial=process.argv.includes('--partial')
for(const [name,label] of Object.entries(labels)){
 const series=['gpu','last'].includes(name)?name:'all'
 const page=series==='all'?name:'sliders'
 const runs={a:[],b:[],c:[],d:[]}
 if(partial && !existsSync(root+series+'/'+page+'-3b.json'))continue
 let reference
 for(const [i,order] of ['abcd','dcba','badc','cdab'].entries())for(const side of order){
  const id=series+'/'+page+'-'+i+side
  const r=JSON.parse(readFileSync(root+id+'.json'))
  const m={...r.measures}
  const {capabilities,before,after,painted,feedback,queries}=r.extra
  assert.ok(r.ok && !r.dump.hidden && !r.log.length && !r.errors.length && r.cpu===6 && r.dpr===2 && r.page===page && after.kind===page,id)
  assert.ok(capabilities.coarse && capabilities.parallel && r.gpu.includes('M4 Pro'),id)
  assert.ok(r.dump.contexts.length && r.dump.contexts.every(c=>c.state==='live'),id)
  assert.ok(m['motion.frames'] && m['motion.draws'],id)
  for(const s of [before,after])assert.deepEqual(s.viewport,[393,780,2])
  const w=r.dump.wins.find(x=>x.name==='motion')
  m.copy=['drawImageGL','drawImage','transferGL','closeGL'].reduce((t,k)=>t+(w.ms['g2d.'+k]??0),0)
  m.blits=w.n['gl.blitFramebuffer']??0
  m.draw2dMs=w.ms['g2d.drawImage']??0
  m.window=w.t1-w.t0
  m.loadDraws=r.dump.wins.find(x=>x.name==='load').n['gl.drawArrays']??0
  m.preInputTasks=r.dump.vitals.longtasks.filter(([t])=>t<w.t0 && t>m['load.firstGlass']).reduce((n,[,len])=>n+len,0)
  m.compiles=w.n['gl.linkProgram']??0
  if(page==='cards'){
   assert.equal(after.y-before.y,1200)
   m.midScrollDraws=w.frames.filter(f=>f.ts>=w.t0+300 && f.ts<w.t0+860).reduce((sum,f)=>sum+(f.n['gl.drawArrays']??0),0)
  }
  if(page.startsWith('select')){
   const release=w.inputs.find(e=>e.type==='pointerup')
   assert.ok(release && after.panel===Number(page.slice(6)) && after.history.join()==='2',id)
   const worst=w.frames.reduce((a,b)=>a.gap>b.gap?a:b)
   m.releaseToDraw=release.toDraw
   m.worstFromRelease=worst.ts-release.ts
   m.worstLinks=worst.n['gl.linkProgram']??0
   m.worstTask=Math.max(0,...r.dump.vitals.longtasks.filter(([t,d])=>t+d>worst.ts&&t<worst.ts+worst.gap).map(([,d])=>d))
  }
  if(page.startsWith('slider')){
   const n=page==='slider'?1:8
   assert.deepEqual(before.values,Array(n).fill(40))
   assert.deepEqual(after.values,Array(n).fill(83))
   assert.equal(painted.filter(Boolean).length,n)
   const shape=[before.main,after.canvases,[...new Set(after.history)]]
   reference??=shape
   assert.deepEqual(shape,reference,id)
   const moves=feedback.slice(1,-1)
   assert.equal(feedback[0].type,'pointerdown')
   assert.equal(feedback.at(-1).type,'pointerup')
   assert.ok(moves.length===24 && moves.every(e=>e.type==='pointermove' && e.copied>=e.received && e.received>=e.at),id)
   validation.sliderMoves+=moves.length
   m.delivery=median(moves.map(e=>e.received-e.at))
   m.afterDelivery=median(moves.map(e=>e.copied-e.received))
   m.delivery95=quantile(moves.map(e=>e.received-e.at),.95)
   m.afterDelivery95=quantile(moves.map(e=>e.copied-e.received),.95)
   m.distinct=new Set(moves.map(e=>e.copied)).size
  }
  if(series==='gpu'){
   const ctx=queries.ctx
   assert.ok(ctx.length && ctx.every(q=>q.ext&&!q.disjoint&&!q.left),id)
   const time=k=>{
    assert.equal(ctx.reduce((s,q)=>s+(q.counts['motion '+k]??0),0),w.n['gl.'+k]??0,id+' '+k)
    return ctx.reduce((s,q)=>s+(q.sums['motion '+k]??0),0)
   }
   m.draw=time('drawArrays')
   m.upload=time('texImage2D')+time('texSubImage2D')
   m.mip=time('generateMipmap')
   m.blit=time('blitFramebuffer')
   m.clear=time('clear')
   m.gpu=m.draw+m.upload+m.mip+m.blit+m.clear
  }
  assert.ok(!m['errors.gl']&&!m['errors.console'],id)
  if (['gather','sweep'].includes(page))assert.ok(after.started&&after.history.length===1&&!after.overlays,id)
  runs[side].push(m)
  rows.push({name,side,round:i+1,order,...m})
  outcomes.push({id,main:before.main,canvases:after.canvases,painted,history:after.history,options:after.panel,scroll:after.y-before.y})
  validation.renderers.add(r.gpu)
  validation.total++
 }
 data[name]={label,before:compare(runs.d,runs.b),negar:compare(runs.a,runs.b),react:compare(runs.c,runs.b),negarVsReact:compare(runs.c,runs.a)}
}
const write=(file,s)=>writeFileSync(new URL(file,import.meta.url),s)
const keys=[...new Set(rows.flatMap(Object.keys))]
const csv=[keys.join(','),...rows.map(r=>keys.map(k=>typeof r[k]==='number'?round(r[k],4):r[k]).join(','))].join('\n')+'\n'
const tables=[]
const gap={'gain':'↓','loss':'↑','same':'·'}
function table(title,metrics,only=Object.keys(data).filter(x=>x!=='gpu')){
 tables.push('## '+title,'','| 场景 | 指标 | 优化版 | 0.10.0 | Negar | React | 对原版 | 对 Negar | 对 React |','|---|---|---:|---:|---:|---:|:---:|:---:|:---:|')
 for(const key of only)for(const [k,metric] of Object.entries(metrics)){
  const item=data[key]
  const n=item?.negar[k],r=item?.react[k],b=item?.before[k]
  if(!n||!r||!b)continue
  assert.ok(b.n===4 && b.b===n.b && n.n===4 && r.n===4 && n.b===r.b)
  tables.push('| '+[item.label,metric,n.b,b.a,n.a,r.a,gap[b.verdict],gap[n.verdict],gap[r.verdict]].join(' | ')+' |')
 }
 tables.push('')
}
tables.push('# 本机三方测试明细','','每项取四轮中位数，时间单位为 ms。箭头表示我们相对各对照的数值方向，· 表示未达到判定门槛。次数和面积反映工作量，不能直接换算为速度。','')
table('交互反馈', {downToCopy:'按下至复制',moveToCopy:'移动至复制',moveP95:'移动 P95',delivery:'移动至事件送达',afterDelivery:'送达至复制',delivery95:'事件送达 P95',afterDelivery95:'送达至复制 P95'})
table('选择框打开与最长帧',{releaseToDraw:'首次抬手到下一次玻璃绘制',worstFromRelease:'最长帧起点相对首次抬手',worstLinks:'最长帧内链接次数',worstTask:'重叠长任务时长',compiles:'交互期间程序链接次数'},['select8','select40','select80'])
table('八滑块独立 GPU 查询',{gpu:'五类合计',draw:'绘制',blit:'缓冲复制',clear:'清除',upload:'上传',mip:'多级纹理'},['gpu'])
table('加载',{'load.firstGlass':'首次玻璃绘制','load.fcp':'首次内容绘制','load.longest':'最长任务','load.tbt':'阻塞时间',preInputTasks:'玻璃首绘后至交互前长任务累计'})
table('动画帧',{'motion.gapP95':'帧间隔 P95','motion.gapP99':'帧间隔 P99','motion.gapMax':'最长帧间隔','motion.late':'超过 25 ms 的帧数'})
table('主线程',{'motion.scriptSum':'动画脚本累计','motion.scriptP95':'每帧脚本 P95',copy:'画布复制累计'})
table('渲染工作量',{midScrollDraws:'首次滚动中段绘制次数','motion.uploadMP':'上传百万像素','motion.copyMP':'WebGL 复制百万像素',blits:'缓冲复制次数','motion.draws':'绘制次数','idle.draws':'空闲绘制次数/秒'})
console.log(validation)
for(const [key,d] of Object.entries(data)){
 const t=k=>{const a=d.negar[k],c=d.react[k];return a?[a.b,d.before[k].a,a.a,c.a].join('/')+' '+gap[d.before[k].verdict]+gap[a.verdict]+gap[c.verdict]:'-'}
 console.log(key,...(key==='gpu'?['gpu','blit','draw','clear']:['load.firstGlass','releaseToDraw','moveToCopy','moveP95','motion.gapMax','motion.scriptSum','copy']).map(t))
}
if(!partial){
 assert.equal(validation.total,288)
 assert.equal(validation.renderers.size,1)
 write('metrics.md',tables.join('\n'))
 write('rounds.csv',csv)
 write('stats.json',JSON.stringify(data)+'\n')
 write('validation.json',JSON.stringify({...validation,renderers:[...validation.renderers],outcomes})+'\n')
}
