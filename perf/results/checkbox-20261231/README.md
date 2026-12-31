# 复选框加载和按压响应复测

2026-12-31 · 与 PR #20 原版相比，复选框页面加载阻塞时间从 122.5 降到 116 ms，按下到页面首次绘制从 27.10 降到 11.55 ms。两项均为四轮同向。与上一轮 9 项修复版相比，按下到下一帧也有改善，但加载阻塞和按下到绘制两项未过统计门槛，首次内容绘制增加了 24 ms。

## 问题定位

[上次报告](../interaction-audit-20261231/README.md) 中，复选框页加载阻塞增加 6.5 ms，首次按下到绘制增加 3.7 ms。用同一对生产构建再次对比，两项分别为 129.5 → 133 ms、25 → 28.55 ms，均未过门槛。没有足够证据把上次的差异归因于主题色支持。主示例使用默认色，不会启动 CSS 变量监听。

- **加载**。在[单独记录的挂载过程](mount.json)中，9 项修复版在约 231 ms 开始一个 174 ms 的长任务。Vue 在 391 ms 左右完成挂载，首个画布到 454 ms 才创建，首次 WebGL 上下文创建在 491 ms 左右。此时首屏看不到文档目录，却已经初始化了 38 个导航链接。优化把窄屏目录的交互链接移到浏览器空闲时创建，如果先打开目录或切到宽屏就立即创建。中英文静态 HTML 与桌面首屏均保留目录。首屏主题已经由 HTML 初始化，Vue 只在切换时更新主题和存储。
- **按压**。此前收到按压后仅通知下一个动画帧重绘。现在将指针事件传入现有的 `paintPress`，仅在单个可见控件已绘制、处于静止状态且未启用减弱动效时提前绘制第一步。多个控件仍合批，选中值仍由点击处理，取消手势不切换。旧版在按下事件结束前的画面检查失败，优化后同一检查通过。

## 最终对照

A 为 [PR 原版 fe16b08](https://github.com/TuDouPn/LiquidGlass-Vue/commit/fe16b083efcbe2141615b59f8868ee2b53c2e737)，B 为 [9 项修复版 297247c](https://github.com/TuDouPn/LiquidGlass-Vue/commit/297247c69830868b3802952544b247643d3519ac)，C 为 [最终版 f6c1b1b](https://github.com/TuDouPn/LiquidGlass-Vue/commit/f6c1b1b4e6068476a77ba199e9bfb09653058874)。两组各自交替测量，表内为四轮中位数，单位为毫秒。± 后为中位绝对偏差。

| 指标 | A → C | 判定 | B → C | 判定 |
| --- | ---: | --- | ---: | --- |
| 加载阻塞 TBT | 122.5 ± 1 → 116 ± 1 | 降低 5.3% | 125 ± 0 → 122 ± 15 | 未过门槛 |
| 首次按下到页面绘制 | 27.10 ± 3.30 → 11.55 ± 1.65 | 降低 57.4% | 23.55 ± 3.30 → 15.25 ± 3.70 | 未过门槛 |
| 首次按下到下一帧回调 | 39.50 ± 2.80 → 19.35 ± 2.30 | 降低 51.0% | 37.15 ± 2.65 → 24.05 ± 4.35 | 降低 35.3% |
| 首次内容绘制 FCP | 190 ± 4 → 188 ± 2 | 未过门槛 | 192 ± 0 → 216 ± 16 | 增加 24 ms |
| 交互帧间隔 P95 | 16.727 → 16.75 | 未过门槛 | 16.777 → 16.80 | 未过门槛 |
| 帧脚本耗时 P95 | 0.65 → 0.927 | 未过门槛 | 0.755 → 0.45 | 未过门槛 |

两组均为绘制 96 次、复制 96 次的中位数。FCP 回退仅出现在 B → C。该组 C 的一轮 FCP 晚于两次长任务的开始时间，所以[统计脚本](../../kit/measure.mjs)按原规则将该轮 TBT 计为 0，数据保留。A → C 四轮的长任务都在 FCP 之后开始。TBT 描述整个文档页面的加载，不能直接归为组件自身成本。

### 目标画布和目录首次打开

用[独立脚本](press.mjs)只观察主示例画布，不计入页面 A/B。四轮 B → C 从按下到目标画布复制返回的中位数为 16.20 → 6.85 ms，其中事件送达后为 12.15 → 1.80 ms。两者都未过门槛。所有样本在松手前已更新画面，点击两次后依次变为未选中和已选中。阶段中位数不可相加，计时不含硬件实际呈现。

中间方案在首次展开时创建目录。B → 中间方案的 TBT 为 143 → 117 ms，按下到页面绘制为 31.55 → 11.50 ms，但点击目录到首次可见布局增加了 5.25 ms（15.80 → 21.05）。最终采用空闲预加载，此项在 B → C 为 15.65 → 15.50 ms，未过门槛。四轮 C 在点击目录前均已准备 38 个链接。详细数据见[中间方案](press.json)和[最终方案](pressIdle.json)。

## 样本与验证

[本机环境](environment.txt)为 M4 Pro、Chrome 159，电池供电，模拟 393 × 780 触屏、DPR 2、主线程 6 倍降速、GPU 全速。使用 [checkbox 脚本](../../kit/pages.mjs)连续轻触两次。每组跑 4 轮，顺序为 AB、BA、AB、BA，每次使用新的浏览器。按 [stats.mjs](../../kit/stats.mjs) 判断，差值须大于 5% 基线中位数和 3 倍基线中位绝对偏差，且 4 轮同向。

| 目录 | 数据键 | 比较 |
| --- | --- | --- |
| repeat | review | A → B，复核旧回退 |
| optimized | onDemandVsBefore | B → 中间方案 |
| final | onDemandVsPR | A → 中间方案 |
| idle | vsBefore | B → C |
| pr | vsPR | A → C |

五组 40 个页面样本及两组 16 个独立检查均有效。页面样本均有四个按下和抬起事件、有效 WebGL 绘制和正确的选中终态。没有自动重试、WebGL 错误、控制台报错或上下文丢失。[逐轮记录](rounds.csv) · [完整统计](comparisons.json) · [终端日志](ab.log) · [原始样本](samples.tar.gz)

[回归测试](checks.txt)覆盖触摸、鼠标、键盘、标签点击、禁用、手势取消、无 WebGL、减弱动效、宽窄屏切换和中英文页面。另有[深色 4 个组件 15 个检查点](catalog.json)及[安装包、类型、SSR 和客户端验证](consumer.json)。组件库 JS 各文件分别 gzip 后合计比 B 增加 101 字节，比 A 增加 709 字节。[体积记录](gzip.json)。官网仍有超过 500 kB 的分块提示。本次未验证 Safari 或手机真机。

从仓库根目录复算原始样本，或在对应版本的生产构建启动后重跑。5221 对应 A，5223 对应 B，5222 对应 C。两组串行测量，单独采集画布与目录诊断。

```sh
report=perf/results/checkbox-20261231
out=$(mktemp -d)
tar -xzf "$report/samples.tar.gz" -C "$out"
node --input-type=module - "$out" <<'JS'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { compare } from './perf/kit/stats.mjs'
import { measuresOf } from './perf/kit/measure.mjs'
for (const group of ['repeat','optimized','final','idle','pr']) {
  const read = name => JSON.parse(readFileSync(process.argv[2] + '/' + group + '/' + name, 'utf8'))
  const pair = ['a','b'].map(side => [0,1,2,3].map(i => {
    const r = read(side + '/checkbox@2x-0' + i + '.json')
    assert.ok(r.extra.ok && !r.errors.length && !r.log.length)
    assert.ok(r.dump.contexts.every(c => c.state === 'live') && r.measures['motion.draws'] > 0)
    return measuresOf(r)
  }))
  assert.deepEqual(compare(...pair), read('ab.json').result['checkbox@2x'])
  console.log(group, 'OK')
}
JS
```

```sh
out=$(mktemp -d)
for port in 5223 5221; do
  npm run perf:ab -- --a "http://127.0.0.1:$port" --b http://127.0.0.1:5222 --pages checkbox --rounds 4 --dpr 2 --outcomes --out "$out/$port"
done
node perf/results/checkbox-20261231/press.mjs http://127.0.0.1:5223 http://127.0.0.1:5222 "$out/press.json"
```
