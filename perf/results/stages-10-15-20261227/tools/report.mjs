// Build a read-only dashboard after verify-ab. All displayed metrics and their
// four pairs come from the archived production results. No network calls.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
const root=join(import.meta.dirname,'..')
const [target='index.html',base='15/base',previous='15/previous']=process.argv.slice(2)
const fields=[
  ['load.firstGlass','第一笔玻璃复制','ms','从导航起算。官网中可能是页头或示例之外的另一块玻璃。'],
  ['motion.gapP95','帧间隔 P95','ms','整段交互的 rAF 间隔，包含等待动效结束的静置时间。'],
  ['motion.gapP99','帧间隔 P99','ms','每轮取 P99，再对四轮取中位数。极少的长帧会影响此值。'],
  ['motion.gapMax','最大帧间隔','ms','每轮取最长的相邻 rAF 间隔，再对四轮取中位数。'],
  ['motion.late','超过 25 ms 的间隔','次','按每秒 60 帧的 1.5 倍间隔计数。'],
  ['input.toFrame','输入至下一帧时间戳','ms','首个按下或按键至后续动画帧的时间戳。它不代表显示器真正显示画面的时间。'],
  ['input.toDraw','输入至绘制','ms','页面内任一受测画布的首笔绘制。Slider 自身画布另有专项。'],
  ['input.seen','输入到达主线程','ms','第一个按下或按键事件的时间戳到页面捕获处理，发生在控件执行交互处理之前。'],
  ['input.eventMax','最长输入事件','ms','交互期间由浏览器报告的 Event Timing 最大时长。没有事件达到报告门槛时留空。'],
  ['motion.scriptSum','脚本累计时间','ms','受探针包裹的动画回调累计时间，不含所有页面脚本。'],
  ['motion.scriptP95','脚本每帧 P95','ms','每个 rAF 内被记录的脚本时间。'],
  ['motion.scriptMax','脚本最慢帧','ms','各轮最慢一帧的脚本时间取中位数。'],
  ['motion.syncMs','交互同步耗时','ms','交互期间同步读取和查询的累计时间。'],
  ['motion.sync','交互同步操作','次','交互期间探针记录的同步读取和查询次数。'],
  ['motion.styles','样式读取','次','交互期 getComputedStyle 调用数。'],
  ['motion.rects','位置读取','次','交互期读取元素几何位置的调用数。'],
  ['motion.draw2d','二维画布绘制','次','交互期记录的 Canvas 2D 绘制总量。'],
  ['motion.shadedMP','着色面积估算','MP','按视口和裁剪区估计的累计着色面积，不能换算为 GPU 用时。'],
  ['motion.draws','WebGL 绘制','次','交互期间的绘制次数也受到实际动画帧数影响。'],
  ['motion.copies','玻璃画布复制次数','次','交互期间从共享画布复制的次数。需同时考虑输出的帧数和每次复制面积。'],
  ['motion.uploadMs','纹理上传耗时','ms','交互期间上传调用的主线程累计时间。'],
  ['motion.uploadMP','纹理上传面积','MP','累计上传的百万像素，不能换算为显存峰值。'],
  ['motion.uploads','纹理上传次数','次','只计交互窗口，加载阶段另行统计。'],
  ['motion.copyMs','玻璃画布复制耗时','ms','整段交互的主线程调用耗时，也会受到输出帧数的影响。'],
  ['motion.copyMP','玻璃画布复制面积','MP','交互期间复制到展示画布的百万像素。'],
  ['motion.mipMs','生成 mipmap 耗时','ms','主线程计时。独立 GPU 查询结果见第十二阶段。'],
  ['motion.mips','生成 mipmap 次数','次','交互期间重新生成多级纹理的次数。'],
  ['motion.mipMP','生成 mipmap 面积','MP','需要重新生成多级纹理的底图总像素。'],
  ['load.compileToGlass','编译到首次复制','ms','从首次编译请求到第一笔玻璃画布复制，其中还包括初始化等开销。'],
  ['load.syncMs','加载同步耗时','ms','加载期间探针记录的同步读取和查询的累计时间。'],
  ['load.longest','加载最长任务','ms','探针加载窗口内由浏览器报告的最长任务。'],
  ['load.tbt','加载阻塞时间','ms','按项目探针的加载窗口计算，各页面的等待时长可以不同。'],
  ['load.lcp','最大内容绘制','ms','当前页面上的最大内容元素绘制时间。'],
  ['load.fcp','首次内容绘制','ms','首次绘制页面内容的时间。'],
  ['ctx.live','存活 WebGL 上下文','个','计时结束时仍可观测且上下文未丢失。'],
]
const read=f=>readFileSync(f,'utf8').replace(/^\uFEFF/,'')
function data(dir,name){
  const file=f=>join(root,dir,f)
  const json=f=>JSON.parse(read(file(f+'.json')))
  const {summary}=json('validation')
  const {result,rounds}=json('ab')
  const budget=json('budget')
  assert.ok(rounds===4&&!summary.issues&&!summary.missing&&summary.total===Object.keys(result).length*8)
  const [header,...lines]=read(file('rounds.csv')).trimEnd().split(/\r?\n/).map(r=>r.split(','))
  const values=lines.map(row=>Object.fromEntries(header.map((h,i)=>[h,row[i]])))
  const rows=[]
  for(const key of Object.keys(result)){
    const trials=values.filter(r=>r.key===key)
    assert.equal(trials.length,8)
    const metrics={}
    for(const [m] of fields){
      const d=result[key][m]
      if(!d)continue
      const samples=['a','b'].map(side=>trials.filter(t=>t.side===side).sort((a,b)=>Number(a.round)-Number(b.round)).map(t=>t[m]?Number(t[m]):null))
      assert.ok(samples.every(s=>s.length===4))
      metrics[m]={...d,samples}
    }
    rows.push({page:key.split('@')[0],metrics})
  }
  return {dir,name,rows,summary,exceeded:budget.over.b}
}
const series=[data(base,'原始 Vue 0.9.0'),data(previous,'第八阶段 Vue')]
if(previous.endsWith('/previous-part')){
  assert.ok(series[1].rows.every(row=>series[0].rows.some(x=>x.page===row.page)))
  series[1].name+='（已完成 16 页）'
}else assert.deepEqual(series[0].rows.map(r=>r.page).sort(),series[1].rows.map(r=>r.page).sort())
const payload=JSON.stringify({fields,series}).replaceAll('<','\\u003c')
const html=read(join(import.meta.dirname,'dashboard.html')).replace('/*DATA*/null',payload)
writeFileSync(join(root,target),html)
console.log(target,series.map(s=>[s.dir,s.rows.length,s.summary.total,s.exceeded.length]))
