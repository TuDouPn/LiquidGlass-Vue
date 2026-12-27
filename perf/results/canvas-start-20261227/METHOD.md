# 第六阶段复测方法和中间方案

## 版本

基线 A 为第五阶段完成时的工作区，版本 0.9.0，基于 `a58f2a88d65053f55ad84aa96d101c45d6d03950`，包含前期未提交的修改。A 的生产入口及 assets 文件大小与 SHA-256 同[第五阶段 F](../multi-render-20261227/f/builds.json)核对一致。各候选只与同一时段交替运行的 A 比较，不能跨轮次直接相减。每版目录下的 changes.patch 都从 A 生成。

| 版本 | 改动与处置 | 数据 |
|---|---|---|
| [B](b/changes.patch) | 用 ResizeObserver 跟踪宽度，画布尺寸在渲染器内更新。30 个滑块启动最长任务 856 → 776 ms。加载阻塞 69.5 → 78.5 ms，未过门槛 | [四轮](b/metrics.md) |
| [C](c/changes.patch) | 实验在超过 100 Hz 的动画尾段合并部分微小更新。Switch 与 Checkbox 复制耗时分别从 193.80 降至 153.20 ms、91.00 降至 74.05 ms。[160 Hz 开关](tail-c/switch-160.json)最大单通道差 8，[复选框](tail-c/checkbox-160.json)最大差 45，停稳后仍有 188 个像素不同。已撤回，后续版本逐帧更新 | [四轮](c/metrics.md) |
| [D](d/changes.patch) | 以普通轨道元素接收指针，SDK 保留范围输入和表单。仅光照变化时缩小复制范围，完整覆盖时清空整张画布。Switch 复制面积下降，耗时 160.25 → 153.40 ms，未过门槛 | [四轮](d/metrics.md) |
| [E](e/changes.patch) | 单独更新 CSS 占位内容，不挂载空标签。测试用 Canvas copy 合成模式直接覆盖完整内容。Checkbox 总复制耗时从 86.25 增至 90.80 ms，四轮同向，已撤回该模式 | [四轮](e/metrics.md) · [有标签](labelled-e/metrics.md) |
| [F](f/changes.patch) | 保留占位内容隔离，恢复普通合成并收紧阴影边界。Checkbox 形状与阴影参数完全一致时只更新透镜和变化的填充 | [最终结果](metrics.md) |

[基线诊断](trace-a.json)、[B 诊断](trace-b.json)和 [E 诊断](trace-e.json)为各一次 Chromium 主线程追踪，主要用于定位工作发生位置。首次基线追踪的最长脚本任务约 958 ms，其中微任务约 229 ms。轨道测量与视图更新分开后可见布局由两次变为一次。追踪本身有开销，嵌套时间不能累加，诊断样本不参与四轮统计。

## 指标与范围

- 生产构建在本机通过 gzip 服务提供。Chrome 模拟 393 × 780 触屏，DPR 2，CPU 六倍降速，GPU 全速。每个样本使用新浏览器，每组按 AB、BA、AB、BA 交替。按[统计工具](../../kit/stats.mjs)比较中位数，绝对差值必须同时超过基线的 5% 与三倍 MAD，且至少 80% 配对方向一致，四对需要全部同向。实际负载会影响不同批次的数值。
- [第五阶段脚本](../multi-render-20261227/bench.mjs)测 8 个同步 Switch、8 个同步 Checkbox，以及 30 个 Slider 同时加载。两组操作只触发一次，最终必须全部选中。加载组要求 30 个控件全部在加载窗口提交画面且值为 42，不触发手势。标准多实例夹具不带标签，另用[带标签夹具](labelled.mjs)对所有 30 项加上不同的可见标签。
- [第四阶段脚本](../slider-latency-20261227/bench.mjs)复测单个和 8 个联动 Slider。每轮收到 24 次触摸移动，全部从 42 到 85。moveToCopy 为从事件时间戳到目标画布下次 drawImage 返回的时长，先在一次拖动中取中位数，再跨四轮取中位数。它不能说明像素实际何时呈现在屏幕上。
- 加载阻塞 load.tbt 累加首次内容绘制后、加载窗口结束前启动的长任务超过 50 ms 的部分。overlap 先计算各长任务与该区间重叠部分再扣除 50 ms。load.longest 包括首次内容绘制前的最长主线程任务。allReady 为最后一个输出画布首次 drawImage 返回时间。
- Canvas 复制同时计 WebGL 到 2D、2D 到 2D 两条路径。allCopyMs 是两类 drawImage 主线程调用耗时之和，不含清空、GPU 执行或页面合成。allCopyMP 根据传给 drawImage 的宽高估算复制百万像素，不能换算为实际显存带宽。meanPixels 和 meanCopyUs 是每个样本中总量除以复制次数，再跨样本统计。
- [动画尾段测试](tail.mjs)在固定虚拟帧间隔下比较联动组的首项与第八项。读取合成在夹具底色上的两个画布，逐像素比较每帧颜色并统计复制次数。60、120、160 Hz 为时钟步长，和浏览器实际显示器刷新率无关，不能用于性能结论。另用项目标准录制器独立比较整页截图与画布哈希。

## 从仓库根目录复算

运行 `node perf/results/canvas-start-20261227/report.mjs` 复算已存档的 gzip JSON，检查构建、交互、上下文、控制台、帧与计时记录。结果仅更新本阶段表格与补充统计。

以下 PowerShell 以本阶段最终工作区为起点，将代码复制到新的临时目录。反向补丁只应用于 A 的临时副本，后续阶段如有修改须先找到匹配的快照。

```powershell
$r = 'perf/results/canvas-start-20261227'
$m = 'perf/results/multi-render-20261227'
$s = 'perf/results/slider-latency-20261227'
$pair = 'perf/results/stages-10-15-20261227/tools/pair.mjs'
$o = 'perf/out/canvas-repeat'
if (Test-Path $o) { throw 'Choose a new output folder' }
node $pair snapshot . "$o/a"
node $pair snapshot . "$o/f"
git apply --check --reverse --directory="$o/a" "$r/f/changes.patch"
if ($LASTEXITCODE -ne 0) { throw 'Check the snapshot version' }
git apply --reverse --directory="$o/a" "$r/f/changes.patch"
foreach ($v in 'a','f') { node $pair build "$o/$v" "$o/$v/controls" controls }
node $pair serve "$o/a/controls" "$o/f/controls" "$o/ab" "$m/bench.mjs" "$o/ab" switch checkbox cold
node $pair serve "$o/a/controls" "$o/f/controls" "$o/ab" "$s/bench.mjs" "$o/ab" many solo
node "$r/labelled.mjs" "$o/a" "$o/f"
node $pair serve "$o/a/labelled" "$o/f/labelled" "$o/labels" "$m/bench.mjs" "$o/labels" cold
node $pair serve "$o/a/controls" "$o/f/controls" "$o/tail" "$r/tail.mjs" "$o/tail" 60 120 160
node $pair frames "$o/a/controls" "$o/f/controls" "$o/frames" "$o/png" --pages switch,checkbox,slider
node "$m/groups.mjs" "$o/a" "$o/f" "$o/groups" --touch
node "$s/optics.mjs" build "$o/a" "$o/f"
node $pair serve "$o/a/optics" "$o/f/optics" "$o/rapid" "$r/rapid.mjs"
npm run build
node "$r/api.mjs" "$o/api"
node perf/kit/check-controls.mjs
node perf/kit/check-glass.mjs
```
