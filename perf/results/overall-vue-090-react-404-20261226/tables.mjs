import { readFileSync,writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { join } from 'node:path'
const file = name => join(import.meta.dirname, name)
const read = name => JSON.parse(readFileSync(file(name)))
const { ab,cb } = read('cross/comparison.json')
const names = {slider:'Slider',switch:'Switch',checkbox:'Checkbox',many:'10 × Switch',tabs:'Tabs',button:'Button',cards:'Card 滚动',gather:'Gather',bar:'TabBar',select8:'Select 8',select40:'Select 40',select80:'Select 80',sweep:'Sweep'}
const fmt = x => x.toLocaleString('en-US',{maximumFractionDigits:3})
function change(r){
  if (!r || r.n !== 4) return '—'
  if (r.a === 0) return r.b === 0 ? '0' : '+'+fmt(r.delta)
  return (r.delta > 0 ? '+' : '')+(100*r.delta/r.a).toFixed(1)+'%'
}
function value(r) {
  if(!r || r.n !== 4) return '—'
  return fmt(r.a)+' → '+fmt(r.b)+(r.verdict==='same' ? '' : ' **'+change(r)+'**')
}
function table(title,columns,group){
  const rows = Object.entries(names).map(([id,name]) => '| '+[name,...Object.keys(columns).map(k=>value(group[id][k]))].join(' | ')+' |')
  return ['### '+title,'','| 场景 | '+Object.values(columns).join(' | ')+' |','|---|'+Object.keys(columns).map(()=> '---:|').join(''), ...rows, ''].join('\n')
}
const text = ['# 同场景四轮中位数','',
  '每格先列参照版本，再列当前 Vue。加粗的变化通过项目阈值。时间单位为 ms，面积单位为百万像素。缺少四对有效值的指标以横线标记。基数为零时给出绝对增量。完整数据见[逐轮记录](rounds.csv)和[阈值及配对方向](comparison.json)。','',
  '首次玻璃指页面第一次 WebGL 到 2D 画布的复制。Select 此时只有触发器。输入到 rAF 使用首次输入后探针观察到绘制时的下一次回调时间戳，可能早于实际调用。脚本仅累计动画回调，详见[派生分析](DERIVED.md)。Card 采用脚本滚动。转场由普通按钮触发，加载期没有目标玻璃。','',
  '累计成本包括动作后观察窗口。不同实现可能在同一时间内提交不同数量的绘制，面积、脚本和复制时间需结合帧间隔解读。','']
const csv=['pair,scenario,metric,base,current,delta,percent,threshold,down,up,n,verdict,interpretation']
for (const [pair,group] of Object.entries({ab,cb})){
  text.push(pair==='ab'?'## 原始 Vue → 当前 Vue':'## React 4.0.4 → 当前 Vue','')
  text.push(table('首次加载和输入',{'load.firstGlass':'首次玻璃','load.longest':'加载最长任务','input.toDraw':'输入到绘制','input.toFrame':'输入到 rAF'},group))
  text.push(table('交互帧间隔',{'motion.gapMedian':'P50','motion.gapP95':'P95','motion.gapP99':'P99','motion.gapMax':'最大值'},group))
  text.push(table('交互期间的累计工作量',{'motion.uploadMP':'上传面积','motion.copyMP':'复制面积','motion.copyMs':'复制耗时','motion.scriptSum':'rAF 脚本耗时'},group))
  for (const [id,stats] of Object.entries(group)) {
    for(const [k,r] of Object.entries(stats)) {
      assert.ok(r.n>0 && r.n<=4)
      csv.push([pair,id,k,r.a,r.b,r.delta,r.a ? (100*r.delta/r.a).toFixed(2):'',r.bar,r.down,r.up,r.n,r.n===4?r.verdict:'incomplete',r.interpretation||''].join(','))
    }
  }
}
writeFileSync(file('cross/TABLES.md'), text.join('\n'))
writeFileSync(file('cross/metrics.csv'),csv.join('\n')+'\n')
