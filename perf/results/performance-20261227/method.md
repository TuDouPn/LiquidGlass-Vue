# 测试边界和复现

2026-12-27 同一台 Windows 主机，Chrome 无头模式，ANGLE NVIDIA GeForce RTX 5060 Ti / D3D11，393 × 780 触屏视口，DPR 2，主线程六倍降速，GPU 全速。每个样本新启动浏览器，本地服务。主对照和官网计时串行执行。所有指标均为各自独立批次的四轮中位数。[stats.mjs](../../kit/stats.mjs)要求差值超过基线 3 倍 MAD 和基线中位数 5% 中的较大值，且至少 80% 同向，四轮即四对同向。未过门槛表示证据不足。脚本为每个指标单独判断，没有进行多重检验校正。

## 版本与归档

|批次|顺序与范围|结果和原记录|
|---|---|---|
|baseline|C 上游主线与 A 本轮开始时的 Vue。CA、AC、CA、AC，6 个场景|[指标](baseline/metrics.md) · [逐轮](baseline/samples.json.gz)|
|improved|A 与[初版 B](after.patch)，AB、BA、AB、BA，6 个场景|[指标](improved/metrics.md) · [逐轮](improved/samples.json.gz)|
|optimized|A 与[调整版 D](final.patch)，AD、DA、AD、DA，4 个场景|[指标](optimized/metrics.md) · [逐轮](optimized/samples.json.gz)|
|submitted|A 与[修订 E](accepted.patch)，AE、EA、AE、EA，复测 Input|[指标](submitted/metrics.md) · [逐轮](submitted/samples.json.gz)|
|adjusted|A 与[最终 F](release.patch)，AF、FA、AF、FA，复测 Tabs|[指标](adjusted/metrics.md) · [逐轮](adjusted/samples.json.gz)|
|官网第一版|A 与 E 的完整 Input 页面，AB、BA、AB、BA|[计时结果](site/ab.json) · [A 逐轮](site/a) · [B 逐轮](site/b) · [资源指纹](site/builds.json)|
|官网最终版|A 与 F 的完整 Input 页面，AB、BA、AB、BA|[计时结果](site-final/ab.json) · [A 逐轮](site-final/a) · [B 逐轮](site-final/b) · [资源指纹](site-final/builds.json)|

B 先测了 6 组。D 的四组包括第二次 Input 试验、轮播私有画布、Switch 批量分发和 Card 取消反射预读。E 对比 D 在收起水滴的预热任务上主动提交查询，并将首张反射初始化限定为固定轨道。F 删除首帧额外反射采样，恢复 A 的比较时机。Tabs 使用 F 的结果，Slider 使用 B，Carousel、卡片和 10 个 Switch 使用 D，独立 Input 使用 E，官网 Input 使用 F。每行注明实测版本，没有将多个版本混算或声称 F 在所有场景都做过独立四轮。未用不同批次推算 F 对 React 的精确比率。

[独立测量脚本](fixture/bench.mjs)和[单次采集](fixture/sample.mjs)根据第九阶段的测试工具调整。两端的 UI SDK 均为 0.1.0-beta.13，React 19.2.8。上游 React 来自本机只读副本，已核对 Git 工作树干净且 HEAD 与远端一致。生产入口见 [React](fixture/a.tsx) 与 [Vue](fixture/App.vue)，构建产物的字节与 SHA-256 见[清单](artifacts.json)。Vue 四个构建的 CSS 去掉作用域和动画名称中的生成哈希后相同。首次试跑的两个场景只用于校验页面，不参与统计。

## 操作

- 独立页面先等待首次玻璃，静置 700 ms，采集 650 ms 空闲窗口。打开交互窗口后等待 200 ms，执行操作，再等 1200 ms。首次玻璃指首次 GL 至 2D 复制。控件的首次玻璃可能早于其他玻璃就绪。输入框异步预热可在该等待时间内进行，刚加载就打字的表现可能不同。
- Input 两次校验失败，分别为必填、邮箱格式，先输入 me，再补 @a.co 并成功提交一次。typing.firstDraw 从首个 input 事件时间戳算到后续第一笔 GL 绘制或复制。input.toDraw 从首次点击提交按钮算起，其中包括人工等待。两者都不等于文字上屏时间。官网页有其他玻璃控件，下一笔 GL 调用也可能来自其他控件。
- Carousel 的四张纯色卡片宽 252 px、高 154 px。均开启折射和循环，从第二张滑到第三张。上游方向控制在下方，Vue 箭头位于两侧且会采集边缘背景，布局与实际绘制对象存在差异。
- Tabs 从 Week 依次选择 Month、Day。10 个 Switch 同值联动，点按两次。Slider 从 40 拖至 83。Card 24 张静态卡片，滚动两次各 600 px，检查实际位移。
- 检查前台状态、触屏窗口、活跃 GL 上下文、非透明结果、最终值、错误和控制台。最长事件为 Chrome Event Timing 最大报告值，含排队与呈现等待。帧间隔混合了活跃帧与静置帧，不能换算成实际手机帧率。

## 指标解释

- motion.copyMs 只看从 GL 画布到 2D 的 drawImage。motion.canvasMs 额外合入普通 drawImage，包括背景合成与批量分发。两者均为同步调用耗时，无法折算到 GPU 时间和带宽。motion.canvasMP 为累计目标像素量。始终对每轮先合计再取中位数。
- load.styles 为加载期 getComputedStyle 次数。motion.reads 包含所有 2D getImageData。motion.dd 为探针识别的背景采集次数。数字增加有时是绘制帧增加带来的，需结合时间一起读。所有数据保留脚本的原始 gain、loss、same 标签。
- 上游与 Vue 的页面结构、控件排布和程序选择不同，跨框架结果用来选优化目标。前后两版 Vue 的同操作对照用于评价改动效果。不能把跨框架差异归结为框架本身。未验证真机、功耗和 Safari。

## 复核

在仓库根目录运行以下命令，用已归档数据重新核对判定。每个 samples.json.gz 解压后是用样本文件名作键的 JSON 对象，无需手动解压。

```sh
node perf/results/performance-20261227/compare.mjs perf/results/performance-20261227/baseline ca input carousel tabs many cards slider
node perf/results/performance-20261227/compare.mjs perf/results/performance-20261227/improved ab input carousel tabs many cards slider
node perf/results/performance-20261227/compare.mjs perf/results/performance-20261227/optimized ad input carousel many cards
node perf/results/performance-20261227/compare.mjs perf/results/performance-20261227/submitted ae input
node perf/results/performance-20261227/compare.mjs perf/results/performance-20261227/adjusted af tabs
node perf/results/performance-20261227/site-verify.mjs
node perf/results/performance-20261227/site-verify.mjs site-final
```

如需重跑，用独立工作副本和空的 perf/out/performance 目录。将本轮结束时的源码保存为 release，反向应用 release.patch 到副本得到 before，再以 before 为底分别应用 after.patch、final.patch、accepted.patch 得到 after、final、accepted。五个快照均使用 [pair.mjs](../stages-10-15-20261227/tools/pair.mjs) 的 snapshot 命令生成。把本目录的 fixture 复制到同级 cross，在 cross 目录运行 npm ci。将上游 2107a38 的 src/components/liquid-glass 及 LICENSE 按原路径放入 cross/react。回到项目根目录，在 PowerShell 中运行下列命令。

```powershell
$cross = 'perf/out/performance/cross'
node "$cross/build.mjs" c a b d e f
$env:SIDES='ca'
node "$cross/bench.mjs" baseline carousel input many tabs slider cards
$env:SIDES='ab'
node "$cross/bench.mjs" improved input tabs carousel many cards slider
$env:SIDES='ad'
node "$cross/bench.mjs" optimized input carousel many cards
$env:SIDES='ae'
node "$cross/bench.mjs" submitted input
$env:SIDES='af'
node "$cross/bench.mjs" adjusted tabs
```

只在独立副本中运行 [archive.mjs](archive.mjs) 以防覆盖本次记录。官网验证使用相同的 before 和最终源码，分别构建后用 pair.mjs serve 提供两个生产目录并调用 [site-input.mjs](site-input.mjs)，输出到新目录。[录帧脚本](visual.mjs)接收两个生产目录、结果目录和临时图片目录。
