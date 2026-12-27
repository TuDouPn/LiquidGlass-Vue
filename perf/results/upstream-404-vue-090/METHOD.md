# 测试方法与复现

## 比较对象

- A 为 [React 4.0.4](https://github.com/bilalgursen/liquid-glass/commit/b467fca70a57142a82e77e1bdaae4f7352e30537)，提交 `b467fca70a57142a82e77e1bdaae4f7352e30537`。对照 [PR #186](https://github.com/bilalgursen/liquid-glass/pull/186) 合并代码。后续 [PR #188](https://github.com/bilalgursen/liquid-glass/pull/188) 的深色面板不在本次实验中。
- B 为 [Vue 0.9.0](https://github.com/TuDouPn/LiquidGlass-Vue/commit/a58f2a88d65053f55ad84aa96d101c45d6d03950)，提交 `a58f2a88d65053f55ad84aa96d101c45d6d03950`。
- Intel Core Ultra 7 265K，Windows 10.0.26300 x64，Chrome 159.0.8154.113 headless，ANGLE D3D11，NVIDIA GeForce RTX 5060 Ti，驱动 32.0.16.2140。项目 [env.mjs](../../kit/env.mjs) 的 SystemInfo、chrome://gpu 和 WebGL2 渲染器均指向硬件 GPU。支持并行编译和 GPU 计时扩展。本次未在计时窗口内启用 GPU 查询、录屏或跟踪。
- 模拟 393 × 780 触屏，DPR 2，渲染器主线程降速 6 倍，GPU 全速。浅色 sRGB。浏览器回调间隔在部分窗口约为 3.1 ms，不能把回调次数当作屏幕帧率。本机数据不代表手机、Safari、低功耗 GPU 或其他驱动。
- Node 24.11.1、Vite 7.3.8、Tailwind CSS 4.3.5，React 和 React DOM 19.2.8，Vue 3.5.47，双方 UI SDK 0.1.0-beta.13。脚本从双方组件源文件构建生产页面，使用相同的 CSS 入口、静态背景、字体、文案和交互目标。每端入口包含多个场景的代码，按路径只挂载当前组件。加载数据含整套测试页的脚本开销，不能作为单个组件的包大小、官网耗时或框架本身的速度。

## 分组和时间窗口

每组各端四轮，顺序 AB、BA、AB、BA。同一台电脑串行，使用新浏览器配置，禁扩展，未清理系统及驱动缓存。A 和 B 分别监听 127.0.0.1 的 5221 和 5222 端口。

- `core` 每轮每端启动一个浏览器，依次在新标签页测 Slider、Switch、Checkbox、Tabs、10 个 Switch，关闭上一页后再开下一页。除第一个场景外，可能受到同一浏览器早先页面的影响。
- `solo` 每个场景、每端、每轮均启动全新浏览器。包括独立 10 个 Switch、Button、Card、Gather、TabBar 和 Select 两种长度。多实例复测独立保留。
- `wave` 对 Sweep 采用独立浏览器与新的结束校验。初始判据要求 body 下没有画布，上游保留了隐藏的快照画布，因此整批旧 Sweep 均排除。正式组校验可见覆盖层移除、绘制实际发生且变更恰好一次。
- 诊断组只用于查明实际渲染和潜在等待位置。初期试跑和额外注入的诊断数据均不参与四轮统计。最早一次诊断直接读取组件画布，触发 Chrome 重复读取警告，已作废。随后用离屏副本检查非透明像素，同时记录目标文字的 checkVisibility、画布复制与超过 25 ms 的程序查询。每种长度各端一次，Vue 另作一次最多等待 45 秒的观察。

通过 [CDP](../../lib/cdp.mjs) 在导航前注入 [probe.js](../../kit/probe.js) 并开启 CPU 降速。控件等到第一次 WebGL 向 2D 画布复制后再等 700 ms，转场测试初始仅显示普通按钮。空闲窗口 650 ms。动作窗口开始 200 ms 后触发操作，通常在操作后再观察 1200 ms，Gather 为 2200 ms，Sweep 至少 6300 ms。测试结束后再读画布检查非透明内容，转场用绘制记录及覆盖层状态核对。每个样本检查视口、实际回调或滚动终点、上下文、控制台与 WebGL 错误。对多画布控件，至少一张非透明只证明控件有输出，不保证所有图层逐帧一致。

## 场景和校验

| 场景 | 操作与预期 |
| --- | --- |
| Slider | 320 CSS px，初值 40，关闭数字读数。按 [pages.mjs](../../kit/pages.mjs) 从宽度 42% 拖至 85%，24 次移动，标称间隔 22 ms。实际值和滑块位置互相校验。 |
| Switch、Checkbox | 初始选中，点击、等待 900 ms、再点击。回调须依次为 false、true，最终选中。 |
| 10 个 Switch | 10 个受控开关共用一个值。操作第一项两次带动整组变化。核对回调和全部控件最终状态。 |
| Tabs | hybrid，三项，初始 Week，依次点 Month、Day，间隔 900 ms。核对两个值及选中状态。 |
| Button | hybrid、lg，点击一次，检查回调恰好一次。交互发生在玻璃就绪后，未测试编译期输入。 |
| 卡片滚动 | 24 张 350 × 100 CSS px 的 hybrid 卡片，间距 20 px。用页面时钟分两段各约 720 ms 向下滚动 600 px，段后各等 300 ms，校验总位移 1200 px。用固定轨迹保证位移，未测原生惯性。 |
| TabBar | 三项相同圆形图标及标签，hybrid。外框统一 350 × 62 CSS px，Vue 仅测试页设高度变量。18 步从第一项向右上拖出，到第三项上方约 100 px 松手，校验 Month。保留各自原生项内边距。 |
| Select | hybrid，256 × 48 CSS px 触发器。8 项、80 项两组，均不搜索。点击并等待至少 1200 ms，确认第二项可定位、列表项数正确，再点第二项。核对回调与 City 2 文本。阻塞可延长实际两次触控间隔。 |
| Gather | 页面中心触发，750 ms 后调用一次结束函数，核对已启动、回调和覆盖层移除。 |
| Sweep | 中心波浪，work 立即完成，背景变色。记录是否启动，返回 false 时执行一次更新并判定本次动画无效。 |

## 统计规则

- [measuresOf](../../kit/measure.mjs) 和 [compare](../../kit/stats.mjs) 负责原始指标与判断。每格取两端各四个样本的中位数。差值绝对值必须大于基线中位数的 5% 和基线 MAD 的 3 倍，至少 80% 配对同向，四轮即四对同向。未过阈值不代表等效。报告为探索性筛查，没有进行多重检验校正。
- `load.firstGlass` 是从导航到首次 WebGL → 2D 复制，记录的是第一个画布。CSS 可能已经可用。FCP 取浏览器首次内容绘制。阻塞合计是加载窗口内开始于 FCP 及其之后的长任务扣除每个任务 50 ms 后求和，未计 FCP 之前的任务。最长任务另列。判读时注意不同的加载窗口长度。
- `input.toDraw` 为首次按下到探针首次观察到绘制，可能来自触发器。与完整面板可读或物理呈现有区别。`motion.gapP95` 统计整个动作窗口含静止期。单次极长停顿可能落在最高 5% 之外，需同时读最大值、超过 25 ms 的间隔数以及两次按下的间隔。
- 上传面积为 texImage2D 与 texSubImage2D 调用涉及的像素估计。复制面积为 WebGL 画布复制至 2D 画布的目标面积。着色区域为视口与 scissor 的交集，合并屏上与离屏 pass，不含 blit 的额外成本。三项不要相加。均无法直接换算 GPU 时间、带宽或功耗。
- 每绘制帧数据只在有 drawArrays 的回调区间内累计对应面积，除以该样本的绘制帧数，再比较四轮中位数。次数与帧数用作解释，不单独按越少越好排序。逐轮 CSV 保留底层指标，JSON 中的 `gain/loss` 是以 B 相对 A、数值较小为优的算术判定。

## 复现

测试夹具使用项目根目录下的 `perf/out/ab404`，保留项目现有依赖。将随附测试包中 `fixture` 下的文件复制到新的空目录 `perf/out/ab404`，在 Vue 仓库根目录执行以下命令。首次配置 Vue 仓库时先运行 `npm ci`。开始前确认两端口可用，输出目录为空。

```sh
git init -q perf/out/ab404/react
git -C perf/out/ab404/react sparse-checkout set src/components perf/bench
git -C perf/out/ab404/react fetch --depth=1 --filter=blob:none https://github.com/bilalgursen/liquid-glass.git b467fca70a57142a82e77e1bdaae4f7352e30537
git -C perf/out/ab404/react checkout --detach FETCH_HEAD
npm ci --prefix perf/out/ab404 --ignore-scripts --no-audit --no-fund
node perf/out/ab404/build.mjs
node perf/kit/env.mjs --out perf/out/ab404/env
node perf/out/ab404/bench.mjs core slider switch checkbox tabs many
node perf/out/ab404/bench.mjs solo many button cards gather bar select8 select80
node perf/out/ab404/bench.mjs wave sweep
node perf/out/ab404/bench.mjs pilot-visible select8 select80
node perf/out/ab404/bench.mjs pilot-wait select8 select80
node perf/out/ab404/report.mjs core solo wave
node perf/out/ab404/tables.mjs
node perf/out/ab404/verify.mjs
```

归档脚本使用修正后的 Sweep 校验，复现命令省略了作废的那组 Sweep。若出现 BAD、异常退出或样本缺失，先查明原因再跑完整分组。独立页面的启动时间也会受设备负载和驱动缓存影响。

