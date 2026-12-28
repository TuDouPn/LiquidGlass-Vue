// Generate reader-friendly comparisons from paired results (React → Vue).
import { readFileSync, writeFileSync } from 'node:fs'
const get = name => JSON.parse(readFileSync(new URL(name,import.meta.url)))
const results = get('cross/comparison.json').cb
const names = {button:'按钮',checkbox:'复选框',checks:'8 个复选框',slider:'滑块',sliders:'8 个滑块',switch:'开关',many:'10 个开关',badge:'滚动徽章',tabs:'分段控件',bar:'底部导航',cards:'24 张卡片滚动',select8:'8 项选择框',select40:'40 项选择框',select80:'80 项选择框',gather:'聚合转场',sweep:'扫光转场'}
const format = s => s?.n===4 ? s.a+' → '+s.b+' '+({same:'·',gain:'↓',loss:'↑'})[s.verdict] : '—'
const lines = ['# React 4.0.7 与 Vue #17 的逐项对照','','每格从 React 到 Vue，取四轮中位数。↓ 下降，↑ 上升，· 未过判定门槛，— 无完整四对。时间单位为 ms。绘制次数和面积衡量工作量，单看这两项无法判断流畅度。','']
for(const [heading,columns] of [
 ['加载',{'load.fcp':'首次内容','load.firstGlass':'首次玻璃复制','load.tbt':'阻塞时间','load.longest':'最长任务'}],
 ['交互和动画',{'motion.scriptSum':'动画回调累计','motion.scriptP95':'每帧脚本 P95','motion.gapP95':'帧间隔 P95','motion.gapP99':'帧间隔 P99','motion.gapMax':'最长帧间隔'}],
 ['输入反馈',{'downToCopy':'按下到画布复制','moveToCopy':'移动到复制','moveP95':'移动到复制 P95','input.eventMax':'最长输入事件'}],
 ['绘制与传输',{'motion.draws':'绘制次数','motion.areaMP':'着色面积 MP','motion.uploadMP':'上传面积 MP','motion.mips':'多级纹理生成次数','motion.totalCopyMs':'全部画布复制时间'}],
 ['空闲与工作窗口',{'idle.draws':'空闲绘制次数/秒','idle.scriptMs':'空闲脚本 ms/秒','motion.windowMs':'交互窗口','motion.pointerGap':'两次按下间隔'}],
]){
 lines.push('## '+heading,'','|场景|'+Object.values(columns).join('|')+'|','|---|'+'---:|'.repeat(Object.keys(columns).length))
 for(const [slug,title] of Object.entries(names)){
  const values=Object.keys(columns).map(k=>format(results[slug][k]))
  if(values.some(x=>x!=='—'))lines.push('|'+title+'|'+values.join('|')+'|')
 }
 lines.push('')
}
writeFileSync(new URL('TABLES.md',import.meta.url),lines.join('\n')+'\n')
for(const key of ['load.firstGlass','load.fcp','load.tbt','motion.scriptSum','motion.gapP95','motion.gapP99','motion.totalCopyMs','downToCopy','moveToCopy','motion.uploadMP']){
 const list = Object.entries(results).filter(([,r])=>r[key]?.n===4)
 const by = v => list.filter(([,r])=>r[key].verdict===v).map(([name])=>name)
 console.log(key,list.length,'↓',by('gain').join(','),'↑',by('loss').join(','))
}
