// Run after verify.mjs for the matching fixture and site builds.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const read=path=>JSON.parse(readFileSync(new URL(path+'.json',import.meta.url)))
const id=process.argv[2]??'final'
assert.ok(['f','h','final'].includes(id))
const labels=['Select 8','Select 40','Select 80','Menu 8','Menu 40','Menu 80','官网 Select','官网 Menu']
const rows=labels.map((label,i)=>{
  const slug=label.split('官网 ').at(-1).replace(' ','').toLowerCase()
  const version=id==='final'?(['menu','menu8','menu80'].includes(slug)?'i':'h'):id
  const phase=i<6?version:'site-'+version
  const data={...read(phase+'/'+slug),...read(phase+'/cost')[slug]}
  return {label:label+' ('+version.toUpperCase()+')',phase,slug,data}
})
const describe=x=>x?.n===4?x.a+' → '+x.b+({gain:' ↓',loss:' ↑',same:''})[x.verdict]:'缺配对'
const out=['# '+(id==='final'?'保留方案':id.toUpperCase())+' 对 A 的八组对照','','由 [overview.mjs](overview.mjs) 汇总四轮中位数。时间单位 ms。↓ 和 ↑ 分别表示通过门槛的数值下降和上升，未标箭头表示低于门槛或四轮方向不一致。绘制次数、长帧次数、调用开销各自统计。标题行以下的场景链接指向逐项结果。']
if(id==='final')out.push('','I 限制了菜单着色器预热的范围，重测了菜单官网示例、8 项和 80 项列表。40 项 Menu 的预热路径和 Select 的按需路径保持不变，沿用 H 测量。每组只使用该轮的 A 作为对照。')
function table(title,columns){
  out.push('','## '+title,'','|场景|'+Object.keys(columns).join('|')+'|','|---|'+'---:|'.repeat(Object.keys(columns).length))
  for(const {label,phase,slug,data}of rows){
    const cells=Object.values(columns).map(key=>describe(data[key]))
    assert.ok(!cells.includes('缺配对'),label+' '+title+' '+cells.join(' '))
    out.push('|['+label+']('+phase+'/'+slug+'.json)|'+cells.join('|')+'|')
  }
}
table('首次展开',{'挂载':'open.dom','首行可见':'open.text','解除滚动限制':'open.unlock','面板出图':'open.glass'})
table('输入和长帧',{'按下到下一帧':'input.toFrame','最长事件':'input.eventMax','展开最大间隔':'open.maxGap','展开超过 50 ms 次数':'open.over50'})
table('整段交互',{'帧间隔 P99':'motion.gapP99','超过 25 ms 次数':'motion.late','脚本累计':'motion.scriptSum','复制累计':'motion.copyMs','平均每次复制':'motion.copyPerCall'})
table('加载及着色器',{'首个玻璃':'load.firstGlass','加载阻塞':'load.tbt','加载链接次数':'load.links','操作链接次数':'motion.links','合计链接次数':'all.links'})
table('加载、空闲、交互合计',{'绘制次数':'all.draws','复制次数':'all.copies','复制耗时':'all.copyMs','动画回调耗时':'all.rafMs'})
out.push('','[口径及中间方案](METHOD.md)')
for(const v of id==='final'?['h','i']:[id])out.push('','['+v.toUpperCase()+' 列表完整数据]('+v+'/metrics.md) · [官网完整数据](site-'+v+'/metrics.md)')
writeFileSync(new URL(id==='final'?'overview.md':'overview-'+id+'.md',import.meta.url),out.join('\n')+'\n')
