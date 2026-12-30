// Generate an offline, dependency-free drill-down from the validated sample CSV.
import { readFileSync,writeFileSync } from 'node:fs'
const path=f=>new URL(f,import.meta.url)
const read=f=>readFileSync(path(f),'utf8')
const [keys,...lines]=read('rounds.csv').trim().split('\n').map(x=>x.split(','))
const stats=JSON.parse(read('stats.json'))
const groups={
 'load.firstGlass':'首次玻璃绘制','moveToCopy':'拖动延迟','moveP95':'拖动延迟 P95','delivery95':'事件送达 P95','afterDelivery95':'送达至复制 P95','downToCopy':'按下到复制',
 'motion.scriptSum':'动画脚本累计',copy:'画布复制累计','motion.gapP95':'帧间隔 P95','motion.gapP99':'帧间隔 P99',
 'releaseToDraw':'选择框抬手到下一次绘制','motion.gapMax':'最长帧间隔','load.fcp':'首次内容绘制','load.longest':'加载最长任务','load.tbt':'加载阻塞',
 'preInputTasks':'首绘后交互前长任务累计','motion.uploadMP':'纹理上传面积','motion.copyMP':'WebGL 来源复制面积',blits:'缓冲复制次数','idle.draws':'空闲绘制频率',gpu:'GPU 分项与合计'
}
const metricData={}
for(const [key,title] of Object.entries(groups)){
 const entries=[]
 for(const [scene,{label,negar,react,before}] of Object.entries(stats)){
  if((scene==='gpu')!==(key==='gpu'))continue
  const metrics=key==='gpu'?{gpu:'五类合计',draw:'绘制',blit:'缓冲复制',clear:'清除',mip:'多级纹理',upload:'纹理上传'}:{[key]:label}
  for(const [metric,name] of Object.entries(metrics)){
   const a=negar[metric],c=react[metric],d=before[metric]
   if(!a||!c||!d)continue
   const rounds=[...'bdac'].map(side=>lines.filter(l=>l[0]===scene&&l[1]===side).map(l=>Number(l[keys.indexOf(metric)])))
   entries.push({name,values:[a.b,d.a,a.a,c.a],rounds,verdict:[d.verdict,a.verdict,c.verdict]})
  }
 }
 metricData[key]={title,entries,unit:key.endsWith('MP')?'百万像素':key==='blits'?'次':key==='idle.draws'?'次/秒':'ms'}
}
writeFileSync(path('compare.html'),`<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Liquid Glass 三方性能对比</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f7f9fc;color:#182741;font:15px/1.6 system-ui,sans-serif}main{max-width:990px;margin:auto;padding:40px 20px}h1{font-size:clamp(25px,4vw,38px);letter-spacing:-.04em;margin:5px 0}p{color:#526078;margin:4px 0 14px}small{font-weight:650;color:#516688;letter-spacing:.05em}
nav{position:sticky;top:0;background:#f7f9fcf5;padding:12px 0;z-index:2;border-block:1px solid #dce3ec}select{font:inherit;font-weight:600;color:inherit;border:1px solid #b3c1d6;border-radius:7px;background:white;padding:6px 10px;max-width:100%}#unit{margin-left:12px}.legend{display:flex;gap:5px 18px;flex-wrap:wrap;margin-top:10px;font-size:13px}.legend span:before{display:inline-block;content:"";background:var(--ink);width:9px;height:9px;border-radius:50%;margin-right:5px}
details{padding:15px 0;border-bottom:1px solid #dce3ec}summary{cursor:pointer;font-weight:650}summary:hover{color:#0065b5}.group{display:grid;grid-template-columns:1fr 86px;align-items:center;gap:3px 6px;margin-top:10px;font:14px/1.3 ui-monospace,monospace;text-align:right}.bar{height:11px;border-radius:0 3px 3px 0;background:var(--ink)}.marks{float:right;font-weight:400;color:#445674;font-size:13px}table{width:100%;text-align:right;background:white;margin-top:12px;font-variant-numeric:tabular-nums;border-collapse:collapse;font-size:13px}th,td{padding:5px}th:first-child{text-align:left}footer{margin-top:22px;color:#526078;font-size:13px}@media(max-width:590px){.marks{display:block;float:none}.legend{font-size:11px;gap:4px 10px}table{font-size:11px}th,td{padding:3px}}
</style>
<main><small>2026.12.29　/　APPLE M4 PRO　·　CHROME 159</small><h1>Liquid Glass 三方性能对比</h1>
<p>17 个常规场景和 1 组 GPU 专项，共 288 个样本。每行显示四轮中位数，点击场景查看每一轮。</p>
<nav><select aria-label="选择指标"></select><span id="unit"></span><div class="legend"></div></nav>
<div id="chart"></div>
<footer>每个场景单独设定横轴，条形从零开始。方向指优化版相对各对照的数值变化，差值须超过对照中位数的 5% 和三倍中位绝对偏差，且四轮同向。<br>393 × 780 模拟触屏，DPR 2，CPU 六倍降速，Metal GPU 全速。拖动计至下一次目标画布复制返回。GPU 专项单独测八滑块联动。次数和面积只表示工作量。</footer></main>
<script>
const metrics=${JSON.stringify(metricData)}
const names=['我们 · 优化版','我们 · 0.10.0','Negar 4.0.10','React 4.0.7'],colors=['#1268cd','#8495af','#bf6018','#14806e']
const sel=document.querySelector('select')
for(const [key,m] of Object.entries(metrics))sel.add(new Option(m.title,key))
const fmt=x=>Number(x.toFixed(3)).toString()
document.querySelector('.legend').innerHTML=names.map((n,i)=>'<span style="--ink:'+colors[i]+'">'+n+'</span>').join('')
function show(){
 const {entries,unit}=metrics[sel.value]
 document.getElementById('unit').textContent=unit
 const verdict={gain:'较低',loss:'较高',same:'未过门槛'}
 document.getElementById('chart').innerHTML=entries.map(({name,values,rounds,verdict:v})=>{
  const scale=Math.max(...values)||1
  const bars=values.map((x,i)=>'<div class="bar" style="--ink:'+colors[i]+';width:'+100*x/scale+'%"></div><span aria-label="'+names[i]+' '+x+'">'+fmt(x)+'</span>').join('')
  const rows=rounds.map((a,i)=>'<tr><th>'+names[i]+'</th>'+a.map(x=>'<td>'+fmt(x)+'</td>').join('')+'</tr>').join('')
  return '<details><summary>'+name+'<span class="marks">对原版 '+verdict[v[0]]+'　对 Negar '+verdict[v[1]]+'　对 React '+verdict[v[2]]+'</span><div class="group">'+bars+'</div></summary><table><tr><th>版本</th><th>第 1 轮</th><th>第 2 轮</th><th>第 3 轮</th><th>第 4 轮</th></tr>'+rows+'</table></details>'
 }).join('')
}
sel.onchange=show
show()
</script></html>`)
