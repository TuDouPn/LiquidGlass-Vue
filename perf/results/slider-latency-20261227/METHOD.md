# Slider 第四阶段 · 方法与复测

对照 A 是第三阶段弹层完成后的本地源码，版本 0.9.0，基于 `a58f2a88d65053f55ad84aa96d101c45d6d03950`，包含之前的未提交改动。B、C、D 都与各自当轮重建浏览器的 A 比较。D 为保留版本。每组目录都有 `builds.json` 记录两边入口与资源的大小及 SHA-256。

## 为什么测控件自己的画布

官网还有页头等其他玻璃控件。沿用[拖动计时方法](../../kit/slider-latency.mjs)，[本轮计时脚本](bench.mjs)只在主 Slider 的 Canvas2D 完成 drawImage 时标记输入已提交。对每次移动分别取事件时间戳、浏览器在 window 捕获阶段收到输入的时间和下一次目标画布复制完成的时间。一次复制可对应多个输入，指标不证明每个事件产生一张独立画面，也不包括合成器和显示器延迟。按下、移动、释放分别记录。对移动先按每次拖动求中位数及 P95，再对四轮取中位数，分段统计不能直接相加。

[一次额外追踪](trace.json)用于定位开销。该次官网拖动共收到 24 次 pointermove，记录到 46 次布局。在第九次移动后执行的动画回调中可见强制布局调用。追踪会改变运行速度，嵌套事件计时有重叠，不计入 A/B。原始事件的摘要由 [profile.mjs](profile.mjs) 采集。

## 场景

- Windows，Node 24.11.1，Chrome 159.0.8154.113，模拟 393 × 780 触屏，CPU 降速 6 倍，GPU 全速。主要结果 DPR 2，另做 DPR 1 纹理计时。每个样本新开浏览器。本机生产构建，端口 5221 和 5222，顺序 AB、BA、AB、BA。没有进行真机、Safari 或耗电测试。
- [独立夹具](../../fixtures/controls/main.js)在页面中央放一个滑块，或在三列中放八个数值联动的滑块。使用[项目 Slider 手势](../../kit/pages.mjs)，从控件宽度的 42% 拖动到 85%，24 步，每步等待 22 ms，使用相同缓动。八实例只拖动第一项，检查所有值一致。官网用带滚动数字的主示例。三种场景实际送达的移动次数、起止值均在逐轮表中。
- [测量工具](../../kit/measure.mjs)统计整段交互和页面全体画布。target 开头的字段只看触摸的 Slider，targetMeanPx 为该样本内每次复制的平均像素数，targetMP 为总百万像素，targetAvgMs 为平均复制耗时。activeP95 只统计发生 GL 到 2D 复制的帧。motion.late 为超过 25 ms 的帧间隔次数。motion.frames 增加时，累计工作量也可能增加。
- [GPU 探针](../../kit/gpu.mjs)在独立单实例上通过 EXT_disjoint_timer_query_webgl2 分别计时，排除计时查询未收集完或 disjoint 的结果。gpuSum 仅加总 drawArrays、generateMipmap 和 texSubImage2D，未测合成器、画布复制或整个 GPU。GPU 查询本身会增加开销，输入与帧间隔取不带 GPU 查询的常规样本。
- levelMean 为调用 generateMipmap 时 TEXTURE_MAX_LEVEL 的平均值，基准层编号为 0。requestedMipMP 按各次调用中从 1 到上限的面积之和估算，逐层宽高除以 2 向下取整并至少为 1。它描述请求的层面积，不代表驱动真实执行量或显存。motion.mipMs 是主线程调用耗时，gpuMipMs 才是 GPU 查询时间。跳过所有 mip 的帧不计入平均层级。
- [统计工具](../../kit/stats.mjs)比较中位数，差值必须同时大于基线的 5% 和基线 MAD 的 3 倍，至少 80% 配对同向才判定有变化，四轮即需四对同向。变化门槛按未舍入值判定。标为 loss 的计数上升有时意味着更新帧数增加，需结合工作量与耗时判断。

## 试验记录

| 版本 | 内容 | 逐项记录 |
|---|---|---|
| [B](b/changes.patch) | 复用 Vue 轨道节点，按当前模糊程度限制层数，按阴影偏移收紧顶部。移动到复制 31.83 → 31.45 ms，未过门槛。捕获到复制 20.43 → 18.90 ms，达到门槛 | [独立与 GPU](b/metrics.md) |
| [C](c/changes.patch) | 拖动更新前读取指针相对画布的位置。独立移动到复制 33.13 → 28.80 ms。官网 49.28 → 44.85 ms 未过门槛，捕获到复制 22.15 → 17.75 ms 达到门槛。官网生成次数 63 → 67.5，触发回退判定 | [独立](c/metrics.md) · [官网](site-c/metrics.md) |
| [D](d/changes.patch) | 透镜抗锯齿边界和阴影范围取并集，只有光照变化时只复制透镜。模糊采样全部落在第 0 层时跳过生成。加入双语更新记录 | [控件和 GPU](d/metrics.md) · [官网](site-d/metrics.md) |

## 复算

在仓库根目录使用 `node perf/results/slider-latency-20261227/report.mjs`。脚本读取各组的 gzip JSON，检查交互、上下文、视口、错误和构建基线，重新运行统计并核对已保存结果。仅重写本报告的汇总表和补充指标。

## 重新计时

以下 PowerShell 命令以本阶段结束时的源码为起点，仅在新的临时目录反向应用差异来还原 A。不要将反向补丁应用到工作区。后续版本如有变化，先核对对应快照。

```powershell
$r = 'perf/results/slider-latency-20261227'
$o = 'perf/out/slider-repeat'
$pair = 'perf/results/stages-10-15-20261227/tools/pair.mjs'
if (Test-Path $o) { throw 'Choose a new working directory' }
node $pair snapshot . "$o/a"
node $pair snapshot . "$o/d"
git apply --check --reverse --directory="$o/a" "$r/d/changes.patch"
if ($LASTEXITCODE -ne 0) { throw 'Source snapshot does not match' }
git apply --reverse --directory="$o/a" "$r/d/changes.patch"
foreach ($id in 'a','d') {
  node $pair build "$o/$id" "$o/$id/controls" controls
  node $pair build "$o/$id" "$o/$id/dist" site
}
node $pair serve "$o/a/controls" "$o/d/controls" "$o/timing" "$r/bench.mjs" "$o/timing" solo gpu gpu1 many
node $pair serve "$o/a/dist" "$o/d/dist" "$o/website" "$r/bench.mjs" "$o/website" site
node $pair frames "$o/a/controls" "$o/d/controls" "$o/frames" "$o/png" --pages slider
node "$r/optics.mjs" build "$o/a" "$o/d"
node $pair serve "$o/a/optics" "$o/d/optics" "$o/pixels" "$r/optics.mjs" "$o/pixels"
node $pair serve "$o/a/optics" "$o/d/optics" "$o/paced" "$r/optics.mjs" "$o/paced" --fixed --paced
node perf/kit/check-controls.mjs
node perf/kit/check-glass.mjs
```

光学检查中的 `--repeat` 只录 DPR 1.25，`--fixed` 从脚本启动冻结时钟并等待程序就绪，`--paced` 在每个 1/60 秒虚拟步长前等待浏览器的原生动画回调。后者的 165 个检查点不用于性能计时。部分复录保留按住与释放首帧的原始 RGBA 字节，以 gzip 压缩，尺寸见同目录的 optics.json。
