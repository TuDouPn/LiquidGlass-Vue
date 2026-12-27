# 第七阶段测量方法与实验记录

## 基线和统计

基线 A 为第六阶段结束时的 Vue 0.9.0 本地工作区，基于 `a58f2a88d65053f55ad84aa96d101c45d6d03950`，包含前期未提交修改。A 的控件入口及 assets 字节数和 SHA-256 已同[上轮最终构建 F](../canvas-start-20261227/f/builds.json)核对。每个候选目录的 `changes.patch` 是相对 A 的源代码差异，各组的 `builds.json` 记录生产资源与散列。

同一台 Windows 电脑，Chrome，393 × 780 模拟触屏，DPR 2，CPU 降速 6 倍，GPU 全速。本机 gzip 服务，每个样本新开浏览器。顺序 AB、BA、AB、BA。按[项目判定规则](../../kit/stats.mjs)比较四轮中位数，变化幅度要同时超过基线 5% 和 3 倍 MAD，至少 80% 配对同向才判定变化，四轮即全部同向。表中 ↑ 或 loss 仅表示数值增加，计数需结合工作量解读。只比较同一批次内的 A 和候选。

## 计时口径

- [触摸测量](press.mjs)采用[原有手势](../../kit/pages.mjs)，从轨道 42% 拖至 85%，24 次移动，步间等待 22 ms。检查单实例、八个中只操作第八项、八项同步和带滚动数值的官网主示例。夹具受操作的值应从 42 变为 85，独立操作时其余七项保持 42，官网应从 40 到 83。
- downToCopy 从 pointerdown 的 timeStamp 到目标画布的 drawImage 返回。downToLastCopy 记录同一渲染回调最后一次画布复制，无法代表后续其他回调或合成器完成时间。moveToCopy 和 moveP95 先取每次拖动的移动中位数与 P95，再跨轮次取中位数。
- input.toFrame 取原探针在绘制后看到的下一次 requestAnimationFrame 时间戳。浏览器为同一帧回调提供相同时间戳，可能早于回调实际运行。downToCallback 在目标画布完成复制后申请新回调，记录回调执行时的 performance.now()。dispatchMs 是从 window 捕获监听器到 window 冒泡监听器的时间，包括其间的应用代码，不是浏览器原生完整交互延迟。以上各项均未测量像素真正显示的时刻。
- [开关、复选框和 GPU 脚本](../multi-render-20261227/bench.mjs)检查八项联动切换，要求只触发一次变更，八项均选中。GPU 另跑同样的八滑块联动手势，通过 [EXT_disjoint_timer_query_webgl2](../../kit/gpu.mjs) 计时，检查上下文、查询有效性和全部回收。gpuSum 为每个样本内绘制、纹理上传和生成多级纹理三类查询耗时的和，再跨轮取中位数。查询有额外开销，无法衡量合成器、位图交接、驱动实际显存或整机功耗。
- [探针](../../kit/probe.js)按 WebGL 源追踪 OffscreenCanvas 与衍生的 ImageBitmap，并把取出位图、实际 drawImage、关闭位图分别计时。motion.copyMs 包括上述三项的主线程调用时间，totalCopyMs 再加其他 2D 复制。控件夹具中的其他复制来自同组 2D 画布，官网也可能包含页面中其他控件。每轮先合计再求中位数，不能把各列中位数直接相加。平均每次耗时 averageCopyUs 使用微秒。totalCopyMP 为 drawImage 目标矩形累计面积，bitmapMP 单列整张交接的源位图面积，单位均为百万像素。
- motion.scriptSum 只计动画回调脚本。提前在事件内完成的首帧不在动画回调耗时内，复制耗时仍计入整个交互窗口。另查事件派发耗时，不将两类时间混为同一指标。所有逐轮原始记录都以 gzip JSON 保存。

## 实验取舍

| 方案 | 检查结果 |
|---|---|
| [B 初测](b/metrics.md) · [差异](b/changes.patch) | 低延迟 WebGL 源加立即按压反馈。使用[原 Slider 探针](../slider-latency-20261227/bench.mjs)和既有联动脚本，显示较大复制收益。与 E 一并撤回 |
| [E 兼容回退](e/metrics.md) · [官网](site-e/metrics.md) · [差异](e/changes.patch) | 低延迟共享源可能在读取前已被下一次绘制改写。[分组检查](groups/differences.json)有 191 个画布哈希不符，同组不同颜色都变成最后一个控件的颜色。[逐帧对照](frames/strict.json)和端点往返检查也失败。八滑块 GPU 三项合计 11.69 → 70.13 ms。该实现和计时不用于最终结论 |
| [F 异步首帧](f/metrics.md) · [差异](f/changes.patch) | 恢复普通 WebGL 源，测试 scheduler.postTask 与常规帧调度。单滑块按下到复制 15.25 → 16.50 ms，回调实际执行 17.30 → 19.05 ms，均未过门槛。未采用额外调度逻辑 |
| [独立色块实验](modes.json) · [脚本](modes.mjs) | 同一源交替填充红蓝并复制到八个画布。直接低延迟源、保留缓冲或同时给目标启用低延迟都存在错误。离屏位图交接结果正确。只用于筛选路线，不纳入四轮性能统计 |
| [H 离屏位图](h/metrics.md) · [差异](h/changes.patch) | 每次 GL 输出后先取出位图，复制后立即关闭。[多颜色检查](group-h/differences.json)通过。Switch 总复制 158.45 → 114.60 ms、Checkbox 87.40 → 62.40 ms。联动滑块 GPU 三类查询 10.63 → 46.02 ms，出现回退 |
| [I 限制整图交接](i/metrics.md) · [官网](site-i/metrics.md) · [差异](i/changes.patch) | 每帧最多两张位图，按 RGBA8 估计源面积不超过 2 MiB，超限使用直接复制。上限描述申请交接的面积，不是驱动分配的上限 |
| [J 连续繁忙帧](j/metrics.md) · [官网](site-j/metrics.md) · [差异](j/changes.patch) | 上一帧持续动画且超过两次独立 GL 绘制时，下一帧只复制局部矩形。仅单控件空闲时提前绘制按压反馈。保留这一版 |
| [K 轻量命中](k/metrics.md) · [差异](k/changes.patch) | 只简化按压命中并采集位置，绘制留在正常回调。单滑块首次复制 15.50 → 16.80 ms、真实回调 18.00 → 18.85 ms，均未过门槛。未采用 |

J 的限制来自两项取舍。I 的八滑块 GPU 三类查询合计从 9.861 增至 25.899 ms。只操作末项时完整复制耗时从 600.65 降至 529.40 ms，但按下事件派发从 2.05 增至 8.45 ms。八项联动时按下到目标复制后的回调实际执行从 16.05 增至 25.05 ms。J 优先减少这些额外工作。H 的多颜色混用问题已解决，I 另有[分组检查](group-i/differences.json)和[逐帧结果](frames-i/strict.json)，均与最终 J 的结果分开保留。

## 复算

从项目根目录运行 `node perf/results/copy-press-20261227/report.mjs`。脚本从原始记录复查构建、视口、可见性、交互结果、事件序列、WebGL、控制台及位图取出与关闭计数，再重算判定。实验阶段的无效开发构建没有纳入对照。

以下命令以本阶段结束时的源码为起点，只在新建的临时副本里恢复 A。使用当前仓库的工具给两版注入相同的测量代码，不能用旧探针漏计位图交接。正式测试将 GPU 与常规计时分开运行。

```powershell
$r = 'perf/results/copy-press-20261227'
$o = 'perf/out/copy-repeat'
$pair = 'perf/results/stages-10-15-20261227/tools/pair.mjs'
$m = 'perf/results/multi-render-20261227'
if (Test-Path $o) { throw 'Choose a new output directory' }
node $pair snapshot . "$o/a"
node $pair snapshot . "$o/j"
git apply --check --reverse --directory="$o/a" "$r/j/changes.patch"
if ($LASTEXITCODE -ne 0) { throw 'Check the snapshot version' }
git apply --reverse --directory="$o/a" "$r/j/changes.patch"
foreach ($v in 'a','j') {
  node $pair build "$o/$v" "$o/$v/controls" controls
  node $pair build "$o/$v" "$o/$v/dist" site
}
node $pair serve "$o/a/controls" "$o/j/controls" "$o/ab" "$m/bench.mjs" "$o/ab" gpu
node $pair serve "$o/a/controls" "$o/j/controls" "$o/ab" "$r/press.mjs" "$o/ab" many one
node $pair serve "$o/a/controls" "$o/j/controls" "$o/ab" "$m/bench.mjs" "$o/ab" switch checkbox
node $pair serve "$o/a/controls" "$o/j/controls" "$o/ab" "$r/press.mjs" "$o/ab" solo
node $pair serve "$o/a/dist" "$o/j/dist" "$o/site" "$r/press.mjs" "$o/site" site
node $pair frames "$o/a/controls" "$o/j/controls" "$o/frames" "$o/png" --pages switch,checkbox,slider,radio
node $pair serve "$o/a/controls" "$o/j/controls" "$o/ab" "$r/compat.mjs"
node "$r/groups.mjs" "$o/a" "$o/j" "$o/group" --touch
node perf/kit/check-controls.mjs
node perf/kit/check-glass.mjs
```
