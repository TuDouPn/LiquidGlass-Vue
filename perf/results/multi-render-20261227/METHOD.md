# 多实例渲染与加载阻塞测试方法

## 对照版本

A 是第四阶段 Slider 优化后的本地源码，基于 `a58f2a88d65053f55ad84aa96d101c45d6d03950`，包含此前的未提交工作。A 的入口与所有 assets 散列已经同[第四阶段的生产候选包](../slider-latency-20261227/d/builds.json)核对一致。每组均使用对应时段交替运行的 A 样本作为基线。运行时机器负载会变化，不能把上次报告的绝对数值和这次的候选直接相减。

| 版本 | 试验结果 | 数据 |
|---|---|---|
| [B](b/changes.patch) | 当前帧内共享轨道纹理和首次输出，保留各自的背景画布。联动时多级纹理生成从 485 降到 65.5 次。首次按下到复制 17.50 → 21.75 ms，达到回退门槛 | [8 个样本](b/metrics.md) |
| [C](c/changes.patch) | 延后私有背景画布分配，集中显示首次输出。阻塞 15 → 0 ms，但光照更新时触发 7 次纹理重分配，上传面积 0.459 → 0.554 MP | [8 个样本](c/metrics.md) |
| [D](d/changes.patch) | 光照更新时复用当帧轨道，合并懒加载。联动滑块阻塞 19.5 → 3.5 ms，移动到复制 58.15 → 43.33 ms。但只操作第八项时移动到复制从 25 增至 29.70 ms，单实例 P95 从 30.12 增至 31.98 ms。按下的开关和复选框有独立高光，其他控件未能共用常规画面，两组绘制次数分别从 333.5 增至 1141.5、189 增至 559 | [48 个样本](d/metrics.md) · [中间版逐帧结果](frames/strict.json) |
| [E](e/changes.patch) | 保留常规画面供同组未按下的控件复用。仅点按一个控件时可借用仍然有效的静态纹理。参考上一次共享者的最高层级，一次生成所需纹理，遇到更高要求立即补齐 | [最终各项结果](e/metrics.md) |
| [F](f/changes.patch) | 单独操作最后一个滑块时，E 移动延迟从 30.60 增至 37.43 ms。F 捕获拖动后先绘制运动控件，再在同一帧处理静止控件的高光。重测八项同步与单独拖动第八项。其余场景及独立 GPU 查询沿用 E | [16 个样本](f/metrics.md) |

## 环境和判定

Windows，Chrome，触屏 393 × 780，DPR 2，CPU 六倍降速，GPU 全速，每次启动新浏览器。本机 gzip 服务提供生产构建，不使用热更新。每组 AB、BA、AB、BA 四对。按[项目统计规则](../../kit/stats.mjs)计算中位数与 MAD，差异同时超过基线的 5% 与 3 倍 MAD，且至少 80% 配对同方向才判为变化。四对需全部同向。仅汇总四对均有的指标，原始样本以 gzip JSON 保留。

- [控件夹具](../../fixtures/controls/main.js)每页挂载同类组件。八实例用三列布局。相同数据的计时样本没有颜色、尺寸差异，混合外观在正确性检查中另测。没有测真实手机、持续运行功耗、Safari 和线上网络。
- [Slider 脚本](../slider-latency-20261227/bench.mjs)复用第四阶段的单滑块和八个同步更新场景。按触发器宽度从 42% 拖至 85%，24 次触摸移动，步间等待 22 ms。所有值从 42 变成 85。moveToCopy 先在一次拖动中求移动事件时间戳到下一次目标画布 drawImage 返回的中位数，再跨四轮取中位数。moveP95 同理。多次输入可共享一次提交，未测实际显示时间。
- [补充脚本](bench.mjs)对独立操作第八个滑块、八个开关联动、八个复选框联动分别计时。第八项变为 85，其余必须保持 42。开关和复选框只触发一次，确认八项均已选中。allReady 为最后一个控件首次 drawImage 提交的时点，没有包含合成器延迟。
- GPU 计时另开八滑块同步拖动，使用 [EXT_disjoint_timer_query_webgl2 探针](../../kit/gpu.mjs)。每次调用单独计时，排除 disjoint 或未完成的查询。gpuSum 是每个样本的 drawArrays、texImage2D、texSubImage2D、generateMipmap 时间之和，再取中位数。未包括 Canvas2D 复制、页面合成和浏览器其他 GPU 工作。查询会影响帧数，不能用 GPU 场景推断输入延迟。
- load.tbt 按[项目加载窗口](../../kit/measure.mjs)计算，累计 FCP 后启动的长任务超出 50 ms 的部分。overlap 额外对跨越 FCP 或窗口结束的任务取交集再扣 50 ms。load.longest 包含 FCP 前的主线程长任务。load.rafMs 仅计动画帧回调脚本。加载阻塞降低不能直接推断页面更早出现。
- rawCopies 记录 WebGL 到 2D 的直接复制，peerCopies 记录该夹具内的 2D 到 2D 复制。allCopies、allCopyMP、allCopyMs 包含两条路径。同伴复制增加时，直接复制减少不代表总次数减少。MP 为百万像素，调用时间单位 ms。motion.late 统计操作期间超过 25 ms 的帧间隔次数。
- [分组检查](groups.mjs)每种组件挂载八项，先交替两种颜色，再运动、拆分、联动、改变主题与尺寸、移除及重新挂载最先绘制的控件、切换为相同外观、离屏超过两秒、返屏、丢失并恢复上下文，最后逐项卸载。每种控件比较 102 个画布哈希，同时核对绘图缓冲尺寸和 WebGL 错误。纹理计数通过创建、删除与上下文丢失统计，包含一张引擎共用的前景占位纹理，不能等同于实际显存。

## 复算与重测

补测 30 个滑块按三列布局同时加载，所有值保持 42，不派发输入。要求全部控件在加载窗口内提交画面。F 的第八项独立拖动额外记录 moveToLastCopy。目标复制完成后排一个微任务，记录当前渲染器同步回调中最后一次画布提交的时间。这覆盖同一回调中排在目标之后的静止控件，仍未测量实际显示时间。A 中异步注册顺序与 DOM 顺序不同，样本中第八个滑块往往最早完成初始绘制。

从仓库根目录执行 `node perf/results/multi-render-20261227/report.mjs`，重新验证所有原始记录并生成报告表格。以下 PowerShell 命令从本阶段最终源码构造 A、E 和 F。仅在全新临时目录应用反向差异，不修改原工作区。后续源码有变化时先核对快照。

```powershell
$r = 'perf/results/multi-render-20261227'
$prev = 'perf/results/slider-latency-20261227'
$o = 'perf/out/multi-repeat'
$pair = 'perf/results/stages-10-15-20261227/tools/pair.mjs'
if (Test-Path $o) { throw 'Choose a new folder' }
node $pair snapshot . "$o/a"
node $pair snapshot . "$o/f"
git apply --check --reverse --directory="$o/a" "$r/f/changes.patch"
if ($LASTEXITCODE -ne 0) { throw 'Check the source version' }
git apply --reverse --directory="$o/a" "$r/f/changes.patch"
node $pair snapshot "$o/a" "$o/e"
git apply --directory="$o/e" "$r/e/changes.patch"
foreach ($v in 'a','e','f') { node $pair build "$o/$v" "$o/$v/controls" controls }
node $pair serve "$o/a/controls" "$o/e/controls" "$o/ab" "$prev/bench.mjs" "$o/ab" many solo
node $pair serve "$o/a/controls" "$o/e/controls" "$o/ab" "$r/bench.mjs" "$o/ab" gpu switch checkbox one cold
node $pair serve "$o/a/controls" "$o/f/controls" "$o/drag" "$r/bench.mjs" "$o/drag" one
node $pair serve "$o/a/controls" "$o/f/controls" "$o/drag" "$prev/bench.mjs" "$o/drag" many
node $pair frames "$o/a/controls" "$o/f/controls" "$o/frames" "$o/png" --pages slider,switch,checkbox
node "$r/groups.mjs" "$o/a" "$o/e" "$o/visual"
node "$r/groups.mjs" "$o/a" "$o/f" "$o/interaction" --touch
node perf/kit/check-controls.mjs
node perf/kit/check-glass.mjs
```
