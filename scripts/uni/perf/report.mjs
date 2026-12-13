import { readFileSync } from 'node:fs'

const runs = process.argv.slice(2).map(path => readFileSync(path,'utf8').trim().split(/\r?\n/).map(line => JSON.parse(line)))
if (runs.length!==2) throw Error('Expected two JSONL files, reference then candidate')
const kind = row => 'first' in row ? 'carousel' : 'cpu' in row ? 'energy' : 'idle' in row ? 'touch' : 'idle'
const type = kind(runs[0][0])
const carousel = type === 'carousel'
if (runs.some(run=>run.some(row=>kind(row)!==type))) throw Error('Both files must use the same benchmark')
// Earlier traces contain the raw path but only the first crossing of the
// destination. Reconstruct interrupted transitions at the recorded precision.
if (carousel) for (const row of runs.flat()) {
  if (!row.path?.length || 'jumpBack' in row || !['next','previous'].includes(row.action)) continue
  const distance = Math.abs(row.path.at(-1)[1])
  if (distance <= 1) continue
  row.jumpBack = row.path.some(([,dx],i,a)=>i>0 && Math.abs(a[i-1][1])>distance*.9 && Math.abs(dx)<distance*.3)
  if (!row.jumpBack) continue
  const end = row.path.findLastIndex(([,dx])=>Math.abs(dx)<distance-2)+1
  const motion = row.path.slice(0,end+1).filter(([,dx])=>Math.abs(dx)>1)
  const updates = motion.filter(([,dx],i)=>dx!==motion[i-1]?.[1])
  row.arrived = row.path[end][0]
  row.moves = updates.length
  row.motionGap = Math.max(0,...updates.slice(1).map(([t],i)=>t-updates[i][0]))
}
function scenario(row) {
  if (!carousel) return row.name
  if (row.nativeSwipe) return row.name + ' Android 连续滑动'
  return row.name + (['left','right'].includes(row.action) ? ' 手势' : ' 箭头')
}
const names = new Set(runs.flat().map(scenario))
const median = values => {
  const a = values.filter(Number.isFinite).sort((x,y)=>x-y)
  return a.length ? Math.round((a[Math.floor(a.length/2)] + a[Math.floor((a.length-1)/2)])/2) : '—'
}
function group(name, part='') {
  const rows = runs.map(run => run.filter(row => scenario(row)===name && row.ok))
  const diff = fn => rows.map(list=>median(list.map(fn))).join(' → ')
  const field = key => diff(row=>row[key])
  const n = rows.map(list=>list.length).join('/')
  if (part==='present') {
    const device = key => diff(row=>row.present[key])
    return [name, n, device('fps'), device('gap'), diff(row=>row.present.frames[0]), field(carousel?'held':'down'), field(carousel?'first':'response')]
  }
  if (part==='movement') return [name,n,...['moves','motionGap','jump','arrived'].map(field)]
  if (carousel) return [name,n,...['held','first','fps','gap','uploads','reads'].map(field)]
  if (type==='energy' || type==='idle') {
    const rate = key => diff(row=>row[key]*1000/row.ms)
    const counts = [field('draws'),field('uploads')]
    return type==='energy' ? [name,n,rate('cpu'),rate('thread'),...counts,field('copies')] : [name,n,field('ms'),...counts]
  }
  const idle = key => diff(row=>row.idle[key]*1000/row.idle.ms)
  if (part==='cost') return [name, field('uploads'), field('reads'), field('draws'), field('hidden'), idle('uploads'), idle('draws')]
  return [name,n,field('down'),field('up'),field('response'),field('fps'),field('gap')]
}
function table(headers,part) {
  const line = cols=>console.log('| '+cols.join(' | ')+' |')
  line(headers)
  line(headers.map((_,i)=>i?'---:':'---'))
  for(const name of names) line(group(name,part))
  console.log()
}
if (runs.flat().some(row=>row.present)) {
  const rows = runs.flat().filter(row=>row.ok)
  if (!rows.length || !rows.every(row=>row.present && row.present.ms===rows[0].present.ms)) {
    throw Error('Both runs must use SurfaceFlinger with the same sample window')
  }
  console.log('## 应用窗口实际呈现\n')
  console.log(`按下后 ${rows[0].present.ms} ms，设备刷新率 ${[...new Set(rows.flatMap(row=>row.present.hz))].join('/')} Hz。首帧为窗口下一次呈现，可能与操作无关。\n`)
  table(['场景','有效次数','实际 FPS','最长间隔 ms','下一帧 ms',carousel?'按住 ms':'按下回调 ms',carousel?'首次移动 ms':'状态更新 ms'],'present')
}
if (type==='energy') {
  console.log('## WebView 进程开销\n')
  console.log('CPU 按每秒折算，进程含主线程。绘制、上传和复制是整个采样窗口的调用次数。\n')
  table(['场景','有效次数','进程 CPU 毫秒/秒','主线程 CPU 毫秒/秒','WebGL 绘制','纹理上传','2D 画布复制'])
} else if (type==='idle') {
  console.log('## 静置观察\n')
  table(['场景','有效次数','时长 ms','WebGL 绘制','纹理上传'])
} else if (carousel) {
  console.log('## 轮播切换\n')
  table(['场景','有效次数','按住 ms','首次移动 ms','帧率估算','最长间隔 ms','纹理上传','读回'])
  if ('moves' in runs[0][0]) {
    console.log('## 图片实际位移采样\n')
    table(['场景','有效次数','位置变化次数','移动中最长间隔 ms','最大单步 %','到位 ms'],'movement')
    for (const [i,run] of runs.entries()) {
      const arrows = run.filter(row=>row.ok && ['next','previous'].includes(row.action) && 'jumpBack' in row)
      if (arrows.length) console.log(`${i?'优化后':'优化前'}箭头切换时跳回起点 ${arrows.filter(row=>row.jumpBack).length}/${arrows.length} 次。\n`)
    }
  }
} else {
  console.log('## 触摸与帧间隔\n')
  table(['场景','有效次数','按下 ms','松手 ms','状态更新 ms','帧率估算','最长间隔 ms'])
  console.log('## 渲染开销\n')
  table(['场景','纹理上传','读回','绘制','隐藏画布更新','空闲上传/秒','空闲绘制/秒'],'cost')
}
console.log('## 样本检查\n')
runs.forEach((run,i)=>{
  const invalid=run.filter(row=>!row.ok)
  const issues = [...new Set(invalid.map(row=>row.name))].join('、')
  console.log(`${i?'优化后':'优化前'}共 ${run.length} 次，${invalid.length?'未通过检查的 '+invalid.length+' 次已排除，涉及 '+issues:'全部通过检查'}。\n`)
})
