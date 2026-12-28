# Vue PR #17 与上游 4.0.7 的差异

2026-12-28（北京时间） · Vue [d30a14b](https://github.com/TuDouPn/LiquidGlass-Vue/commit/d30a14b71450817b1c2468003a64fdbc17fe93fd) · React [64e8148](https://github.com/bilalgursen/liquid-glass/commit/64e81488d06060c6e5d3a4625a25d8fcf31afc0b)

**建议优先补单个视图绘制失败时的隔离。** 现有可见性和跨域处理可保留。没有证据表明需要用上游的 WebGL 检查替换 Vue 的动态 Canvas 检查。

从[原始移植基线](https://github.com/bilalgursen/liquid-glass/commit/476bd84cf60d344ce76c76625bfde2ece43bfe4b)到上游当前 main，核心目录累计有 39 个文件变化。以[上次核对的 4.0.5](https://github.com/TuDouPn/LiquidGlass-Vue/blob/8b9e135b8fd4fa91758f207d5c1af870e7e60791/perf/results/upstream-review-20261227/README.md)为起点，[本次增量](https://github.com/bilalgursen/liquid-glass/compare/2107a389cc0afecacc98e94c3ebb935123eea4d9...64e81488d06060c6e5d3a4625a25d8fcf31afc0b)涉及 9 个核心文件和 1 个文档文件。Slider、Switch、Checkbox 所用的 controls 目录没有变化。这两次合并没有直接解决[本机控件复测](../copy-press-m4-20261228/README.md)中的按压和联动问题。

## 已合并的更新

| 变化 | Vue 当前实现 | 判断 |
|---|---|---|
| 12 月 28 日 01:03，[4.0.6 #189](https://github.com/bilalgursen/liquid-glass/pull/189) 采纳 #187。一次收到多次进出视口通知时取最终状态 | [GlassLayer](../../../src/components/upstream/GlassLayer.vue#L961)、[弹层](../../../src/components/upstream/popup.ts#L1567)、Badge、移动透镜、TabBar 和滑动确认都取末条。[多目标观察器](../../../src/components/upstream/controls/glass/runtime.ts#L676)逐项处理 | 已覆盖，多个目标仍需分别处理 |
| 01:33，[4.0.7 #190](https://github.com/bilalgursen/liquid-glass/pull/190) 调整后采纳 #185。跳过不可读画布，恢复受污染的采样画布 | [背景采样](../../../src/components/upstream/dom-snapshot.ts#L110)反复检查动态 Canvas 和视频。图片缓存考虑 CORS 模式和重新加载。[纹理上传](../../../src/components/upstream/engine.ts#L2390)与[亮度读取](../../../src/components/upstream/glass-adapt.ts#L52)均有恢复路径 | 已覆盖常见场景。上游[按 currentSrc 缓存视频检查结果](https://github.com/bilalgursen/liquid-glass/blob/64e81488d06060c6e5d3a4625a25d8fcf31afc0b/src/components/liquid-glass/dom-snapshot.ts#L1162)，保留 Vue 同地址重新授权时的复查 |
| 4.0.7 [包住每次 draw](https://github.com/bilalgursen/liquid-glass/blob/64e81488d06060c6e5d3a4625a25d8fcf31afc0b/src/components/liquid-glass/engine.ts#L4600)，每个出错视图仅报一次，重建共享中间画布 | Vue 的上传保护仅处理 SecurityError，[常规和按钮绘制](../../../src/components/upstream/engine.ts#L4188)直接调用 draw | 已复现缺口。建议优先隔离，保留最后成功帧，失效相关缓存并验证下一帧恢复 |

### 本机复现

- 在 Vue 生产构建运行 [check-visibility.mjs](../../kit/check-visibility.mjs)。深浅主题均通过，含同批可见性通知、真实跨域 Canvas 从可读变不可读再恢复、内部上传失败恢复、视频同地址切换授权、按钮触摸与键盘、Select 选择 express。[原始结果](visibility.json)
- 将三个版本的 engine.ts 分别打包，在 Chrome 中用 getGlassEngine() 注册两个可见的普通视图。每次设为 dirty 并 wake，间隔两次动画回调。正常时 lens 返回 null，中间两次只让第一个视图的 lens 抛出 Error，记录第二个视图的 lens 是否被调用。结果只代表该绘制路径，不涵盖按钮合并前的测量或 step 回调。

| 版本 | 第二个视图在正常、故障、故障、恢复四轮中被调用 | 未捕获异常 | 引擎错误日志 |
|---|---|---:|---:|
| 上游 4.0.5 | 是、否、否、是 | 2 | 0 |
| 上游 4.0.7 | 是、是、是、是 | 0 | 1 |
| Vue #17 | 是、否、否、是 | 2 | 0 |

### 动态 Canvas 检查耗时

上游[取一个像素交给 WebGL](https://github.com/bilalgursen/liquid-glass/blob/64e81488d06060c6e5d3a4625a25d8fcf31afc0b/src/components/liquid-glass/engine.ts#L5086)，跳过引擎自己登记的画布。Vue 对已检查过的动态源复用 1 × 1 的 2D 画布，通过边界外的透明像素检查读取权限。

在 M4 Pro、Chrome 159、Metal 上，仅在临时副本中导出两边实际的 isClean，用 esbuild 打包压缩，初始化各自引擎。393 × 780 模拟触屏，DPR 2，CPU 降速 6 倍，GPU 全速。每个样本新开浏览器，四轮顺序为 AB、BA、AB、BA，A 为上游，B 为 Vue。每帧更新同一个外部 2048 × 1024 Canvas 的颜色，预热 12 帧后记录 60 次检查。首批空页面的 CSS 视口为 980 × 1946，已排除。正式记录逐样本检查视口、来源可读性、WebGL 错误和控制台异常。

| 来源 | 上游 60 次累计中位数 | Vue 60 次累计中位数 | [项目判定](../../kit/stats.mjs) |
|---|---:|---:|---|
| 2D Canvas | 15.50 ms | 9.55 ms | Vue 低 38.4%，四轮同向 |
| WebGL2 Canvas | 15.25 ms | 12.65 ms | 未过门槛，两轮各胜 |

两种来源的单次 P95 均未过门槛。[逐轮计时](cost.json)只覆盖可读外部画布的重复检查，不含首次采样、整页绘制、GPU 完成或真实手机。不能据此推断框架整体速度。

## 仍在审阅的更新

[上游 #184](https://github.com/bilalgursen/liquid-glass/pull/184) 已基于 4.0.7 更新，核对时为 [3100603](https://github.com/bilalgursen/liquid-glass/commit/3100603efdaeb0de24224450b2b1121cf81fbac1)，尚未合并。其内存降幅以 React 4.0.7 为基线。

Vue 已有零尺寸初始化、[离屏两秒宽限期](../../../src/components/upstream/offscreen.ts)、[释放反射、磨砂与前后景纹理](../../../src/components/upstream/engine.ts#L2860)、[回收关闭面板](../../../src/components/upstream/popup.ts#L1646)和[返屏保留帧](https://github.com/TuDouPn/LiquidGlass-Vue/blob/8b9e135b8fd4fa91758f207d5c1af870e7e60791/perf/results/offscreen-20261226/README.md)。上游提议更早回收。可单独检查 [Badge 缩略图](../../../src/components/GlassBadge.vue#L113)同尺寸重设宽高的成本，复用时要保留清屏和状态重置。没有重测该 PR 的内存数据。
