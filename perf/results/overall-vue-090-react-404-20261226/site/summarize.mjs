// Check the saved site-routes rows before deriving totals for multi-step paths.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { compare, round } from '../../../kit/stats.mjs'

const pages = { home: '首页', components: '组件目录', button: 'Button', select: 'Select', changelog: '更新日志' }
const source = process.argv[2] ?? import.meta.dirname
const assets = { a: 'index-SVuIj-iU.js', b: 'index-Cma-rhHM.js' }
const results = {}
const sum = (files, field = 1) => files.reduce((n, row) => n + row[field], 0)
const timing = ['start', 'update-start', 'updated', 'ready', 'fling', 'first-scroll']
for (const page of Object.keys(pages)) {
  const { rows, comparison } = JSON.parse(readFileSync(join(source, page + '.json'), 'utf8'))
  assert.equal(rows.length, 8, page)
  const runs = { a: [], b: [] }
  const base = { a: [], b: [] }
  for (const [i, row] of rows.entries()) {
    const { round, side, viewport, errors, verification: v, js, added, metrics: m } = row
    assert.equal(round, Math.floor(i / 2))
    assert.equal(side, 'abbaabba'[i])
    assert.deepEqual(viewport, [393, 780, 2])
    assert.deepEqual(errors, [])
    assert.equal(v.ok, true)
    if (!process.argv[2]) assert.ok(js.some(([file]) => file === assets[side]), 'Unexpected entry script for ' + side)
    for (const [name, bytes, decoded] of [...js, ...added]) {
      assert.match(name, /\.js$/)
      assert.ok(Number.isInteger(bytes) && bytes > 0 && Number.isInteger(decoded) && decoded > 0)
    }
    assert.equal(m.requests, js.length)
    assert.equal(m.jsBytes, sum(js))
    assert.equal(m.decoded, sum(js, 2))
    assert.ok(m.jsBytes > 0 && m.decoded > m.jsBytes)
    assert.ok(m.ready > 0 && m.fcp > 0 && m.blocking >= 0)
    assert.ok(Object.values(m).every(x => Number.isFinite(x) && x >= 0))
    const sample = { ...m }
    if (page === 'home') {
      const t = v.times
      assert.ok(v.catalog && v.scroll >= 300 && t.release <= t.fling)
      assert.ok(timing.every((key, j) => Number.isFinite(t[key]) && (!j || t[key] >= t[timing[j - 1]])))
      assert.equal(m.transition, t.ready - t.start)
      assert.equal(m.update, t.updated - t['update-start'])
      assert.equal(m.scroll, t['first-scroll'] - t.fling)
    } else if (page === 'button' || page === 'select') {
      assert.ok(m.code >= 0)
      assert.equal(m.addedBytes, sum(added))
    } else assert.ok(v.scrollY > 200)
    if (page === 'home' || page === 'button' || page === 'select') {
      sample.addedBytes = sum(added)
      sample.pathBytes = m.jsBytes + sample.addedBytes
      sample.pathRequests = js.length + added.length
    }
    base[side].push(m)
    runs[side].push(sample)
  }
  assert.deepEqual(compare(base.a, base.b), comparison)
  results[page] = compare(runs.a, runs.b)
  assert.ok(Object.values(results[page]).every(r => r.n === 4))
}
console.log('Validated 40 route samples and recomputed all comparisons.')
// Passing a folder only checks its data. It never overwrites a previous report.
if (process.argv[2]) process.exit(0)

const signs = { gain: ' ↓', loss: ' ↑', same: '' }
const format = ({ a, b, verdict }, unit = 1) =>
  round(a / unit) + ' → ' + round(b / unit) + signs[verdict]
const cell = (name, key) => format(results[name][key], key.endsWith('Bytes') || key === 'decoded' ? 1000 : 1)
const table = (names, labels) => [
  '| 页面 | ' + Object.values(labels).join(' | ') + ' |',
  '| --- |' + ' ---: |'.repeat(Object.keys(labels).length),
  ...names.map(name => '| [' + pages[name] + '](' + name + '.json) | ' + Object.keys(labels).map(k => cell(name, k)).join(' | ') + ' |'),
].join('\n')
const report = [
  '# 官网加载和首次操作',
  'A 为原始 Vue 0.9.0，B 为八阶段工作区。40 个样本均通过交互、视口、错误记录和请求明细校验，四轮统计与原始文件一致。[方法与复现](METHOD.md) · [各指标中位数、阈值与方向](summary.json)',
  '每格显示 A → B。↓ 和 ↑ 分别表示下降和上升达到项目门槛，无箭头表示未过门槛。时间单位为 ms，KB 使用十进制。表中数字按列独立取中位数。',
  '## 首次加载',
  table(Object.keys(pages), { jsBytes: 'gzip JS KB', requests: 'JS 请求数', decoded: '解压 JS KB', fcp: 'FCP', ready: '目标出现在 DOM', blocking: '长任务阻塞' }),
  '## 首页滑动进入目录',
  table(['home'], { transition: '转场就绪', update: '更新回调', scroll: '滑动至首次滚动' }),
  '## 首次查看示例源码',
  table(['button', 'select'], { code: '点击至源码文本出现' }),
  '## 包含首次操作的 JS 开销',
  table(['home', 'button', 'select'], { addedBytes: '交互新增 KB', pathBytes: '全路径 KB', pathRequests: '全路径请求数' }),
  '首页路径包含进入组件目录和首次滚动，组件详情路径包含查看源码和加载语法高亮。测试使用本机 gzip 服务，未模拟弱网。页面目标出现、源码文本出现和玻璃首绘是不同的时间点。',
].join('\n\n')
writeFileSync(join(source, 'summary.json'), JSON.stringify(results, null, 2) + '\n')
writeFileSync(join(source, 'README.md'), report + '\n')
console.log(report)
