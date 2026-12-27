# 八项改动完成后的上游差异复核

2026-12-27，北京时间 12:15。**优先修复输入框属性与事件丢失，再补 Select 的非受控用法。** 如果目标是贴近上游视觉，优先核对轮播。要判断哪个引擎更快，还需要在相同材质和相同内容下重新测量。

## 基准与范围

- 通过 Git 远端 HEAD、GitHub API 和本地上游检出交叉核对，最新 [main 2107a389cc0afecacc98e94c3ebb935123eea4d9](https://github.com/bilalgursen/liquid-glass/commit/2107a389cc0afecacc98e94c3ebb935123eea4d9) 与[上次核对](README.md)一致。最新合并为 [#188](https://github.com/bilalgursen/liquid-glass/pull/188)，合并时间为北京时间 2026-12-26 00:53:59。[4.0.5](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/docs/content.ts#L3694) 取自上游更新记录。
- 从[原始移植基线](https://github.com/bilalgursen/liquid-glass/commit/476bd84cf60d344ce76c76625bfde2ece43bfe4b)到最新主线，`src/components/liquid-glass` 累计涉及 39 个文件，含 Vue 已移植的内容。本地为 `main` 的 `a58f2a88d65053f55ad84aa96d101c45d6d03950` 加工作区改动，包版本仍为 `0.9.0`。
- 用 TypeScript 语法树逐项比较 [React 组件条目](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/docs/content.ts#L651)和 [Vue 目录](../../../src/site/catalog.ts)。23 个 React 组件条目均有对应项。Vue 共 27 项，额外列出 Radio、Sheet、SwipeList、ThinkingOrbs。目录数量不反映子组件、参数或行为的覆盖度。
- 以下按用户影响排序。浏览器与 SSR 实测限于表单两项，其他结论来自源码及既有报告。未重新跑跨框架性能测试，也未测线上部署。

## 组件差异

| 建议顺序 | 已核对的差异 | 建议验收 |
| --- | --- | --- |
| P1 输入框 | 上游 [GlassInput](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/glass-input.tsx#L267) 把其余输入属性传给内部 Input。[Vue](../../../src/components/GlassInput.vue#L12) 关闭了自动继承，只读取外部 class，内部输入框仅收到显式绑定的参数。 | 保留玻璃外层样式及 SDK 自带的无障碍关联，把输入参数和监听器传给实际控件。验证表单提交、输入法、聚焦、清空和 SSR。 |
| P1 Select | [上游](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/glass-select.tsx#L46) 支持单独设置 defaultValue，非文本选项可从渲染文字提取搜索内容。[Vue](../../../src/components/GlassSelect.vue#L38) 已有 option、empty 插槽，但仍要求 modelValue，搜索按 label 和分组名进行。 | 区分省略绑定和显式 null，验证默认值、受控拒绝和表单重置。为头像旁的副标题、拼音等提供可选搜索字段，保留纯文本无障碍名称。 |
| P1 窄屏弹窗和无障碍 | 上游 [DialogFooter 和 DialogClose](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/glass-dialog.tsx#L265) 支持长文案换行、三按钮堆叠、危险操作样式与异步确认。[Vue](../../../src/components/GlassDialog.vue#L94) 默认提供横排确认和取消按钮，也可以用 actions 插槽自建。上游 [Accordion 操作按钮](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/glass-accordion.tsx#L832) 可分别配置，[Vue](../../../src/components/GlassAccordion.vue#L105) 的上一项、下一项、关闭名称固定为中文。 | 验证窄屏英文长按钮、异步失败后保留弹窗及焦点返回。给手风琴操作按钮开放可访问名称。 |
| P2 轮播视觉和组合 | [上游](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/glass-carousel.tsx#L183) 支持对象形式的 fade、bend，可调整边缘宽度、模糊和折射，提供独立控件。其 [WebGL 边缘实现](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/glass-carousel.tsx#L789) 与 [Vue 的 SVG 位移和 CSS 遮罩](../../../src/components/GlassCarousel.vue#L118) 不同。Vue 已有横竖方向、自动播放和内容插槽。上游 fade 默认关闭，Vue 默认开启。 | 先补边缘参数和控制区插槽，保留旧默认值。对比图片、文字、视频在横竖拖动中的清晰度、掉帧和资源占用，再决定是否增加 WebGL 路径。 |
| P2 错误提示与日期控制 | 上游 [GlassInputError](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/glass-input.tsx#L313) 支持错误匹配、显示时长及显隐回调，[DateReel](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/glass-date-reel.tsx#L71) 允许外部控制器。Vue 使用[内置错误提示](../../../src/components/GlassInput.vue#L36)和[内部日期控制器](../../../src/components/GlassDateReel.vue#L17)，日期可由 v-model 控制。 | 优先补错误持续显示、显隐通知等需求。日期控制器仅在 v-model 无法满足时增加。 |
| P2 自定义组件 | 上游[公共入口](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/index.ts#L12)导出多种 Props 类型、GlassPopupText、GlassSwap、GlassReveal、followGlass 和 useGlassTempo 等。[Vue 公共入口](../../../src/components/index.ts) 没有导出其中多项，但库内已有对应实现。 | 补常用 Props 类型，按稳定性选择公开的辅助接口。Vue 已能用选项插入按钮组分隔线，无须照搬每个 React 子组件名。 |

### 两项可复现的表单现象

在本地 Vite 的 Chrome 页面挂载组件，同时用 `dist-lib` 和 Vue 的 `renderToString` 核对静态输出。

1. 给 GlassInput 传入空字符串模型、name、placeholder、required、autocomplete、maxlength、inputmode、aria-label。两端的原生 input 均有前三个表单属性，后四项均未传入。浏览器中实际聚焦后派发冒泡 input 事件，传给 GlassInput 的 focus、input 监听器各收到 0 次调用。这里没有测试 v-model 更新失败。
2. 给 GlassSelect 传入 Alpha、Beta 两个选项和 `defaultValue="b"`，省略 v-model。浏览器与 SSR 均显示 Beta，同时产生 `Missing required prop: "modelValue"`。底层 SDK 已处理初值，Vue 包装组件的公开声明仍要求绑定。

## 八项改动之后的渲染取舍

| 方向 | 当前差距与建议 |
| --- | --- |
| 复杂背景的快照复用 | [React 记录器](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/dom-snapshot.ts#L729)跟踪语言、字体、文字绘制和部分静态 SVG。[Vue 记录器](../../../src/components/upstream/snapshot-record.ts#L19)遇到文字、图片等会放弃比较，保守重绘。[弹层优化](../popup-cache-20261227/README.md)已减少测量，但普通开合的采集次数仍为 2。优先比较文字密集和图标密集的 Select、Menu，兼测字体加载和主题切换。 |
| 不同画面的多实例 | 上游[主引擎](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/engine.ts#L3204)把多个视图排到共享画布，[控件运行时](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/controls/glass/runtime.ts#L896)使用帧缓冲复制。[Vue 同帧分组](../batch-copy-20261227/README.md)适用于相同输出的 Checkbox、Switch、Slider。[普通玻璃](../../../src/components/upstream/engine.ts#L4012)仍逐视图复制。用不同光照、尺寸和内容的卡片验证收益，控制峰值缓冲与像素误差。 |
| 磨砂缓存 | 上游按视图保留[三层结果](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/engine.ts#L4008)，总预算 250 万像素，每像素 12 字节。[Vue](../frost-multi-20261227/README.md)在共享图外最多增加三份预处理缓存，合计 4 MiB。两者缓存内容和预算口径不同。已有双卡收益，暂不建议放宽。 |
| 着色器与测量 | Vue 已支持[动态组合](../shader-combinations-20261227/README.md)，复杂混合特效下程序数量仍可能增加。上游有[绘制输入录制](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/perf/kit/draws.mjs)、[着色器重放](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/perf/kit/shader.mjs)和[多实例测量](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/perf/kit/many.mjs)。Vue 已有逐帧与 GPU 测试，下一步可补相同绘制输入下的着色器成本比较。 |

## 保留现有行为

- [Select 插槽](../select-slots-20261227/README.md)、[TabBarPanel](../tab-panel-20261227/README.md)、[文档按组件与语言加载](../docs-split-20261227/README.md)、[35 页静态预渲染](../prerender-20261227/README.md)均已落地。TabBar 无绑定时 Vue 默认跳过禁用项，上游取第一项。Vue 另有搜索合并与滚动收起。
- Vue 官网常规示例使用 Hybrid，卡片使用 Frosted。没有 Provider 或单独设置时，[Vue 库](../../../src/components/upstream/glass-surface.ts#L65)沿用 Liquid，[上游常规组件](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/glass-surface.tsx#L68)默认 Hybrid，[上游卡片](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/glass-card.tsx#L96)通常为 Frosted。保留 Vue 兼容性。深色面板的 [4.0.5 调整](../stages-10-15-20261227/13/README.md)也已跟进。
- 上游有独立的[整屏布局指南](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/docs/content.ts#L363)，并为组件提供适用与避用场景。Vue 可补同类内容。上游[更新日志分语言加载](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/scripts/docs-modules.ts#L11)，[Vue 全站更新日志](../../../src/site/ChangelogView.vue#L6)仍汇总双语记录。组件详情页已经分包。

## 未合并提案和性能结论

核对时，[开放 PR](https://github.com/bilalgursen/liquid-glass/pulls)共六项，分别涉及 [#187 可见性](https://github.com/bilalgursen/liquid-glass/pull/187)、[#185 跨域媒体](https://github.com/bilalgursen/liquid-glass/pull/185)、[#184 离屏资源](https://github.com/bilalgursen/liquid-glass/pull/184)、[#183 着色器](https://github.com/bilalgursen/liquid-glass/pull/183)、[#149 大图与首次拖动](https://github.com/bilalgursen/liquid-glass/pull/149)、[#136 Sweep](https://github.com/bilalgursen/liquid-glass/pull/136)。这些提案不计入已合并差距。Vue 已有独立的[可见性与跨域处理](../visibility-20261226/README.md)及[离屏回收](../offscreen-20261226/README.md)。

已有[三方性能对照](../overall-vue-090-react-404-20261226/README.md)使用的是 React 4.0.4 和更早阶段的 Vue。近期 Vue 自身的对照中，Menu 交互帧间隔 P99 从 43.79 增到 46.31 ms，Button 加载与空闲窗口合计 GL 绘制从 186 增到 309 次，首页、目录和指南的 FCP 也有回退。这些是后续复测重点，不能据此断言两端当前的性能排名。
