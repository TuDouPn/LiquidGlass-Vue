# Vue 0.9.0 后续优化实施计划

以[本次摸底](README.md)为起点。以下是建议拆分，尚未修改库、官网或版本号。每项优化先做一个能独立撤回的实验。跨框架对照用来定位问题，是否采用由同一份 Vue 代码改动前后的结果决定。

## 1. 固定基线和验收规则

- [ ] 保留 `a58f2a8` 的生产构建，每个实验以最近一个已验收的 Vue 构建作 A，只加一项变更作 B。最终再与原始 Vue 0.9.0 对照，防止局部收益相互抵消。
- [ ] 为每个场景预先指定主指标、不能退步的指标和预期交互结果。393 × 780 触屏、DPR 2、CPU ×6、GPU 全速，AB、BA、AB、BA。每对必须成功且无页面、控制台、WebGL 错误。指标按 [stats.mjs](../../kit/stats.mjs) 对照，样本不足四对则补测整组。重复实验另列。
- [ ] 将轻量计时与 GPU 计时、跟踪、逐帧录制分开。在相同静态内容和相同动画时刻用 `perf:frames` 与 `perf:pixels` 对比截图、画布哈希。仅凭工作量下降不宣传帧率或功耗改善。性能无稳定收益而复杂度明显上升时，保留测量结果，撤回实验。
- [ ] 使用项目基线中的动效时长、DPR、材质与采样频率。不得为降低成本而裁切阴影、跳过有效动画或在 WebGL 恢复后沿用旧纹理。

## 2. 先查两类直接影响用户的等待

Select 与 Button 同列最高优先级。先用 8 项 Select 建立首次展开的独立复现，记录每个目标画布的首次非透明像素、文字可见时刻和 CSS 后备。不要把触发器首次复制当作展开面板已就绪。同步记录 D3D11 的程序轮询次数，并尝试不注入逐帧探针的对照，用来排除测量干扰。

### 2.1 Button 和 Tabs 首屏玻璃

入口为 [engine.ts](../../../src/components/upstream/engine.ts)、[glass-gpu.ts](../../../src/components/upstream/glass-gpu.ts) 和 [GlassLayer.vue](../../../src/components/upstream/GlassLayer.vue)。

1. 在独立诊断构建记录上下文创建、程序选择、编译提交、完成信号、链接检查、第一次绘制和第一次复制。用 `plain / faced / shaped / single` 标记变体。比较单个按钮、相邻融合按钮、Tabs、Button 后再打开 Select。同步记录 CSS 后备显示及编译期点击结果。
2. 分离脚本解析、GPU 队列等待和首帧实际绘制。补测桌面正常 CPU、D3D11 及可用的第二种 GPU 后端。若瓶颈在程序编译，先只给最常见的单个 hybrid 按钮做精简变体。若瓶颈在等待或调度，先修调度。
3. 验收以首次有效玻璃提前为主。加载最长任务、首次点击反馈、后续弹层首次展开以及程序数量和显存同时记录。保留异步完成轮询、CSS 后备、无扩展和上下文丢失路径。没有就绪程序时避免直接阻塞等待完整变体。

### 2.2 Select 首次展开与列表交互

入口为 [GlassSelect.vue](../../../src/components/GlassSelect.vue)、[popup.ts](../../../src/components/upstream/popup.ts) 和 [GlassPopupSurface.vue](../../../src/components/upstream/GlassPopupSurface.vue)。

1. 分别测 8、40、80 项无搜索列表。分段记录点击、面板进入 DOM、可读文字出现、面板首次有效玻璃、选择第二项、退场、重开和滚动到底。
2. 控制是否预热、手势间隔和弹层高度。记录长帧内的脚本、布局、绘制、程序查询和面板复制。对比第一次与第二次打开。将触发器与浮层两张画布分开。
3. 若改动能缩短最慢帧或输入到面板可用时间，再考虑减少重复布局或缓存静态背景。选项高亮、键盘、触摸滚动、长列表、焦点返回、快速重开和首帧可读性必须保留。

## 3. 先做控件背景复用，再做局部绘制

入口为 [controls/glass/runtime.ts](../../../src/components/upstream/controls/glass/runtime.ts)、[draw.ts](../../../src/components/upstream/controls/glass/draw.ts) 以及各控件的绘制函数。建议拆为三个独立实验。

| 实验 | 最小改动 | 主指标 | 重点回归 |
| --- | --- | --- | --- |
| A 背景复用 | 分开比较轨道、填充、主题与透镜光学状态。仅透镜运动时复用背景纹理与 mipmap | 每次操作及每个绘制帧上传面积、mipmap 次数 | 值改变、主题、颜色、禁用、DPR 和尺寸改变立即失效 |
| B 局部绘制 | 先覆盖 Slider、Switch。合并前后透镜、轨道变化、拉伸和阴影外扩区域，用 scissor 限制着色，按同一区域复制。大面积变化回退全量 | 复制面积、着色面积、主线程累计开销 | 快速反向、端点、回弹、取消手势、键盘及尺寸变化无残影 |
| C 多实例 | 先测 1、10、30 个控件，分别仅一个变化和全部同步变化。多视图同时需要更新时再试批量绘制 | 每次复制面积、实际 GPU 计时、最长帧、峰值缓冲 | 实例卸载、画布交错、恢复上下文、同帧大小不同 |

Checkbox 的单帧复制面积在本机两端相同。先做 A，通过复测再决定是否需要 B。Radio 共用运行时，加入 Vue 内部回归。C 需单独统计离屏着色、blit 和 2D 复制，只有在多实例有收益且单实例无退步时保留。

## 4. Sweep 首次转场

本机 Sweep 输入到绘制、最大帧间隔和程序查询时间均偏高。优先于全局缓存，先分离 WebGL 初始化、程序状态查询、背景采集和第一次绘制。测试首次直接点击、预热后点击、短时间连续触发及取消。仅在瓶颈得到验证后尝试空闲预热或异步完成检查，记录后台编译是否拖慢下一次组件加载。Gather 本机已较快，先保留为回归对照。

## 5. Tabs、TabBar 和通用缓存

1. 在 [GlassTravelLens.vue](../../../src/components/upstream/GlassTravelLens.vue)、[paint-options.ts](../../../src/components/upstream/paint-options.ts) 和 [tab-bar.ts](../../../src/components/upstream/tab-bar.ts) 分开记录底图、前景标签、图标和反射图的上传次数及面积。先试只复用稳定的标签层。主题、选中项、图标、字体、文本、尺寸变化要触发更新。
2. 仍有大量相同的静态背景上传时，再给 [dom-snapshot.ts](../../../src/components/upstream/dom-snapshot.ts) 增加可选的绘制指令比较。先验证静态场景，再覆盖字体就绪、异步图片、主题切换、滚动和遮挡。Canvas、视频、动态图和未识别输入优先走保守刷新。
3. 只有确认磨砂重复计算占主要 GPU 时间时，试点有总量上限、可驱逐的缓存。比较无缓存和不同预算下的命中率、GPU 时间、显存与清理。设置容量前先测工作集。保留现有大图降采样与上下文恢复机制。

## 6. 转场保护与独立任务

- **Sweep、Gather、Wave** 分别测首次和重复触发，记录主线程阻塞、首帧和覆盖层移除。检查 [glass-sweep.ts](../../../src/components/upstream/glass-sweep.ts)、[glass-gather.ts](../../../src/components/upstream/glass-gather.ts) 及 [glass-wave-renderer.ts](../../../src/components/upstream/glass-wave-renderer.ts)。优先复用已有异步基础设施，区分 WebGL1 和 WebGL2。测试拒绝、取消、减少动态效果和丢失上下文。若 `sweepPage()` 返回 false，调用方仍须恰好更新一次。
- **官网拆包** 另测官网真实入口。先记录首页、组件目录、Button、Select 和更新日志首次传输量与交互时间，再分别试验 [main.ts](../../../src/site/main.ts) 路由懒加载及 [component-examples.ts](../../../src/site/component-examples.ts) 示例源码按需加载。覆盖深链、语言切换、代码复制、快速换页和首页首次进入目录。保持预览与源码同源。
- **4.0.5 深色面板** 独立视觉改动。仅在深色 hybrid/frosted 下采用 `#333333` 和默认 `0.7`，保留亮色、liquid、显式 `tint=0`、`optics.dark`、自定义填充和边框。分开验证弹层、子菜单、Dialog、Toast、Accordion 及 CSS 后备。浅色及 liquid 作为应保持一致的对照组。不得混入性能 A/B。

## 7. 合并前验收

在双方 Vue 生产构建分别由 5221、5222 提供时，可使用以下现有命令。控件页命令测的是官网交互，需配合最小测试页验证目标值并复核差异。

```sh
npm run check
npm run build
node perf/kit/check-glass.mjs
npm run perf:ab -- --a http://127.0.0.1:5221 --b http://127.0.0.1:5222 --pages slider,switch,checkbox,radio,tabs,button,select --rounds 4 --dpr 2 --out perf/out/ab-controls
npm run perf:ab -- --a http://127.0.0.1:5221 --b http://127.0.0.1:5222 --pages sweep,home-to-catalog --rounds 4 --dpr 2 --out perf/out/ab-transitions
npm run perf:frames -- --url http://127.0.0.1:5221 --dir perf/out/frames-a --pages slider,switch,checkbox,radio,tabs --dpr 2
npm run perf:frames -- --url http://127.0.0.1:5222 --dir perf/out/frames-b --pages slider,switch,checkbox,radio,tabs --dpr 2
npm run perf:pixels -- perf/out/frames-a perf/out/frames-b
```

最终报告保留收益、退步、未过阈值、异常批次和逐轮数据。按实际变动补全各组件中英更新记录，涉及公共 API 时同步双语 README。性能预算和官网报告单独刷新，版本号与发布另行决定。


