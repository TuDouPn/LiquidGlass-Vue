# PR #18 的选择框、滑块和包体积对照

2026-12-30 · 本地生产构建 · [PR #18](https://github.com/TuDouPn/LiquidGlass-Vue/pull/18)

A 为优化前的 `ded6016881ce7e74773742ad582edc5db42e5b31`，B 对应[优化提交 b5a50bd](https://github.com/TuDouPn/LiquidGlass-Vue/commit/b5a50bdeb4e06d4d0b7e8eca0c5490e9f7341649)，版本均为 0.10.0。[构建清单](sizes.json)记录改动文件校验值和产物大小。`main` 的 `662ef157201ac259fbabfca811cb1032f00c3f32` 仅用作体积参考，性能使用同一套官网示例，避免混入选择框数量差异。

## P0 · 选择框

选择框页面加载同步调用合计 **11.60 → 8.70 ms，减少 25%**，四轮均下降。页面同步调用次数由 131 降到 105。程序链接后暂时保持零值的参数延后查询，参数从非零恢复到零时仍正常写入。首次检查外部图像和画布时复用 1 × 1 探针，改读透明区域，仍执行浏览器的来源检查。探针遇到不可读来源时重置，实时画布和视频仍逐次检查。

| 加载阶段 | A 中位数 ± MAD | B 中位数 ± MAD | 四轮结果 |
|---|---:|---:|---|
| 同步调用合计，ms | 11.60 ± 0.75 | 8.70 ± 0.65 | 改善 |
| 同步调用次数 | 131 ± 0 | 105 ± 0.5 | 改善 |
| getUniformLocation 次数 | 98 ± 0 | 75 ± 0 | 改善 |
| getExtension 次数 | 5 ± 0 | 2 ± 0 | 改善 |
| getImageData 合计，ms | 6.95 ± 0.45 | 5.05 ± 0.40 | 改善 |

四轮都选择了 Next-day delivery。交互窗口内同步调用中位数 109 → 90.5 次，最长帧间隔 141.65 → 99.95 ms。帧间隔 P95 均为 16.80 ms。复制调用耗时 54.80 → 49.60 ms、首次按下至页面绘制 50.75 → 52.35 ms，均未达到判定门槛。整页同步时间包括其他示例，不能直接换算为弹层打开时间。
## P1 · 滑块

在官网主示例中，其他滑块虽在屏幕外，仍与主滑块共用渲染器。现在只有一个控件可见时可提前处理按下反馈。首次横向移动后，收到原始触摸事件会等 Vue 提交绑定值，再尝试提前绘制。匹配到同一指针、时间戳和位置的常规事件时复用这次更新。多个可见控件继续批量绘制，未提供原始事件时继续走常规路径。

| 滑块专项，ms | A 中位数 ± MAD | B 中位数 ± MAD | 判定 |
|---|---:|---:|---|
| 采样到目标画布复制，中位数 | 33.33 ± 0.53 | 21.93 ± 8.83 | 改善 |
| 采样到目标画布复制，P95 | 46.96 ± 0.41 | 27.41 ± 9.41 | 改善 41.6% |
| 采样到页面收到事件，P95 | 32.38 ± 0.53 | 23.01 ± 9.16 | 未过门槛 |
| 页面收到事件到目标画布复制，P95 | 16.14 ± 0.75 | 5.02 ± 0.74 | 改善 68.9% |
| 按下到目标画布复制 | 23.10 ± 2.60 | 22.85 ± 0.45 | 未过门槛 |
| 旧口径，采样到常规事件后的下一次复制，中位数 | 33.33 ± 0.53 | 43.20 ± 3.43 | 增加 |
| 旧口径，常规事件送达到下一次复制，中位数 | 3.18 ± 0.25 | 16.40 ± 0.83 | 增加 |

[专项脚本](../../kit/slider-latency.mjs)对 A 和 B 使用同一套监听器。每轮从 40 拖到 83，记录 24 次移动，四轮每版各 96 次。A 有 0 次、B 有 92 次在对应 pointermove 之前完成了目标画布复制，且复制时的输入值和事件送达时一致。每轮第一步通过常规事件处理。旧指标仍然记录后续复制，它在 B 的多数移动中跳过了已经完成的第一次复制。两版均保留旧指标，便于核查。

B 四轮采样到复制的 P95 分别为 17.26、36.38、37.25 和 18.44 ms，波动较大。系统派发时间也在变化，不能把全部降幅归因于组件。各段 P95 独立计算，不可相加。计时结束于目标画布的 drawImage 返回，无法断言此时屏幕已显示新像素或弹簧动画已经到位。

官网常规测试中，按下到页面有绘制后的下一帧从 36.70 降至 19.55 ms。帧间隔 P95 均为 16.75 ms。帧回调耗时 P95 从 2.05 升至 2.75 ms，四轮都增加。复制次数 132 → 133.5 次，相关调用合计 11.10 → 14.10 ms，均未过门槛。样式读取次数均为 26，布局读取 157 → 158.5 次，首版的额外布局读取没有稳定复现。
## P2 · 生产包

[构建插件](../../../scripts/compact-shaders.ts)只在生产构建处理静态着色器，去除整行说明注释和缩进，保留换行、预处理指令和署名。官网和组件库各检查了 16 段静态着色器，13 段大小变化。逐行去除空白及注释后指令相同，行数和署名相同。动态插值的着色器跳过处理。

| gzip 字节 | main | A | B | B 相对 A |
|---|---:|---:|---:|---:|
| 组件库最大 JS 文件 | 225,268 | 230,628 | 222,423 | −8,205 |
| 组件库 JS 各文件单独压缩后合计 | 243,471 | 248,991 | 240,176 | −8,815 |
| 官网最大 JS 文件 | 240,224 | 244,337 | 236,130 | −8,207 |

组件库和官网最大 JS 文件压缩前分别为 736,464 和 635,576 字节。官网仍有 500 kB 分块提示，未调高阈值。单文件和各文件合计都不能代表一个应用按需引入后的实际下载量。
## 共享渲染器与回归检查

Tabs 页面加载同步调用从 112.5 降到 86 次，交互时着色器参数写入从 2,270.5 降到 2,002.5 次。交互同步调用 3 → 5 次，合计耗时 1.95 → 0.60 ms。首次玻璃复制前记录的着色器相关调用 0.20 → 1.15 ms，加载阶段 getImageData 耗时 2.75 → 4.60 ms，均出现回退。页面首次玻璃绘制 879.65 → 966.60 ms，交互帧间隔 P95 16.80 → 16.75 ms，均未过门槛。

- [组件测试](checks.txt)通过。覆盖共享着色器延迟、材质变更、上下文恢复、视图隔离、拖动取消和反向、触摸与键盘、表单、选择框和转场。
- [独立绘制记录](targets.jsonl)确认两端的控件和画布数量一致。滑块终值 83，选择框弹层有实际像素，Tabs 切至 Month 再返回 Day。三页均启用硬件 WebGL2，支持并行编译。录制期间未混入计时。
- [跨域检查](visibility.json)在明暗主题下均通过，覆盖不可读背景、恢复、视频和相邻图片。[本地测试包](consumer.json)通过 Bundler、NodeNext、SSR、样式和客户端交互检查。
- 用 `perf:frames --pages select,slider,tabs --dpr 2 --wait-shaders` 录制 501 帧。所有画布哈希均一致。[单基线对照](pixels.json)中选择框第 82 帧有 59 个截图像素相差 1 个颜色级别。[同一基线重录](baseline-repeat.json)在该帧也有波动，最大差值同为 1。[双基线复核](with-repeat.json)没有超出基线差异的帧。冻结时钟的录制用于核对画面，真实事件时序见独立拖动专项。
## 方法与证据

- [本机](environment.txt)为接电的 Apple M4 Pro，Chrome 159.0.8154.113，硬件 ANGLE Metal。模拟 393 × 780 触屏，DPR 2，渲染主线程 6 倍降速，GPU 全速，默认画质。未测手机真机和 Safari。
- 复用锁文件一致的 Node 22.22.2、npm 10.9.7 依赖，独立生成生产构建，逐页比对本地服务器返回的 HTML 与磁盘产物。每个样本新开浏览器，按 AB、BA、AB、BA 交替。主批 3 页 × 4 对，另测 4 对滑块拖动。交互窗口从动作前 300 ms 开始，到最后一步后 1800 ms 结束。独立绘制和录帧检查在计时结束后执行。
- 按[项目统计规则](../../kit/stats.mjs)比较四轮中位数。MAD 为中位绝对偏差。变化需超过 A 的 5% 和三倍 MAD，至少 80% 的配对同向，四轮要求四轮同向。未过门槛代表证据不足。页面的 WebGL 绘制、复制调用累计耗时和 GPU 执行时间分别看待。脚本 P95 是 [probe.js](../../kit/probe.js) 记录的帧回调耗时，不包含所有输入处理。
- 最终结果对应 [A/B 判定](ab.json)、[逐轮数据](rounds.csv)、[滑块专项判定](summary.json)、[滑块逐轮数据](drag.csv)、[32 个原始样本](samples.tar.gz)、[页面日志](ab.log)和[专项日志](drag.log)。样本归档内的 ab/a 与 ab/b 对应 A 与 B，drag 目录保留逐次触摸时间戳。
- 保留[首版记录](initial/ab.json)、[首版滑块专项](initial/summary.json)及[首版原始数据](initial/samples.tar.gz)。首版选择框同步耗时 9.80 → 6.85 ms，未过门槛，复制耗时 17.65 → 20.20 ms，出现回退。滑块重复读取布局，触摸采样到复制的 P95 为 38.49 → 37.01 ms，未过门槛。最终版增加了着色器参数延迟查询、合并触摸更新、提前处理单独可见滑块的按下反馈。两批各有独立对照，保留全部轮次，跨批绝对值不直接比较。

### 复测

使用原 PR 和本地候选分别执行 `npm run build`，在两个终端用 `node perf/lib/serve.mjs dist 5221` 和 `node perf/lib/serve.mjs dist 5222` 启动 A、B。回到候选仓库根目录运行以下命令。

```sh
mkdir -p perf/out
work=$(mktemp -d perf/out/tuning.XXXXXXXX)
a=http://127.0.0.1:5221
b=http://127.0.0.1:5222
npm run perf:ab -- --a "$a" --b "$b" --rounds 4 --dpr 2 --pages select,slider,tabs --outcomes --out "$work/ab"
node perf/kit/slider-latency.mjs "$a" "$b" "$work/drag" 4
```

在仓库根目录复算已保存的页面与滑块专项指标。

```sh
r=perf/results/pr18-tuning-20261230
tmp=$(mktemp -d)
tar -xzf "$r/samples.tar.gz" -C "$tmp"
node --input-type=module - "$r" "$tmp" <<'JS'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { compare } from './perf/kit/stats.mjs'
import { measuresOf } from './perf/kit/measure.mjs'
const [, , report, samples] = process.argv
const read = path => JSON.parse(readFileSync(path, 'utf8'))
const rounds = [0, 1, 2, 3]
for (const [page, expected] of Object.entries(read(report + '/ab.json').result)) {
  const runs = side => rounds.map(i => measuresOf(read(samples + '/ab/' + side + '/' + page + '-0' + i + '.json')))
  assert.deepEqual(compare(runs('a'), runs('b')), expected)
}
const drag = side => rounds.map(i => read(samples + '/drag/' + side + i + '.json').measures)
assert.deepEqual(compare(drag('a'), drag('b')), read(report + '/summary.json'))
console.log('All comparisons match')
JS
rm -r "$tmp"
```
