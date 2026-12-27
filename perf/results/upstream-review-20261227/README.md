# 当前 Vue 与上游 React 4.0.5 的差异

2026-12-27 · 官网默认材质调整前的源码和生产包对照

后续官网改动已让首页和常规示例默认使用 Hybrid、卡片示例默认使用 Frosted。组件库的默认材质仍为 Liquid。下文的文件校验和构建数据对应调整前的工作树。

**公开目录没有发现整项缺失。** 最容易让使用者看到差异的是默认材质。已有网站展示不代表安装组件库后的默认外观。渲染实现的主要差别集中在多实例复制、磨砂缓存和首次编译。

## 比较范围

- 本地为 Vue 0.9.0，基于 `a58f2a8` 的工作树。已将当前 209 个产品输入文件与[第十五阶段清单](../stages-10-15-20261227/15/sources.json)核对，内容一致。
- 上游从[初始移植基线 476bd84](https://github.com/bilalgursen/liquid-glass/commit/476bd84cf60d344ce76c76625bfde2ece43bfe4b)到 [main 2107a38](https://github.com/bilalgursen/liquid-glass/commit/2107a389cc0afecacc98e94c3ebb935123eea4d9)。核心目录累计变动 39 个文件，其中包含 Vue 已采用的内容。最近两个合并是[渲染优化 #186](https://github.com/bilalgursen/liquid-glass/pull/186)和[深色面板 #188](https://github.com/bilalgursen/liquid-glass/pull/188)。
- 通过 TypeScript 语法树提取 [React 文档](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/docs/content.ts)的组件条目，与 [Vue 目录](../../../src/site/catalog.ts)逐项匹配。React 23 项全部覆盖，Vue 另列 Radio、Sheet、SwipeList、ThinkingOrbs。目录覆盖只说明有对应组件，不代表所有属性和交互等价。
- [第九阶段三方对照](../overall-vue-090-react-404-20261226/README.md)采用 React 4.0.4 和第八阶段 Vue。[第十五阶段](../stages-10-15-20261227/15/README.md)比较了不同的 Vue 版本。本次没有重新测量 React 4.0.5 与当前 Vue 的相对速度。

## 使用者能看到什么

| 项目 | React | Vue | 建议 |
| --- | --- | --- | --- |
| 无 Provider、无自定义参数 | [常规组件默认 Hybrid](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/glass-surface.tsx#L68)，[Card 默认 Frosted](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/glass-card.tsx#L96) | [库默认 Liquid](../../../src/components/upstream/glass-surface.ts#L65)，[官网示例](../../../src/site/example-code.ts#L4)使用 Hybrid | 保留库默认值。复现上游常规外观时用 `<GlassSurfaceProvider surface="hybrid">`，Card 单独设 `surface="frosted"` |
| 深色面板 | [4.0.5](https://github.com/bilalgursen/liquid-glass/pull/188) 将 Hybrid 和 Frosted 默认调为 `#333333`、70% | [第十三阶段](../stages-10-15-20261227/13/README.md)已跟进，保留 Liquid 和用户自定义光学参数 | 不需要重复移植。色值对齐不能证明两个框架的所有帧完全一样 |
| Select | [选项和空状态](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/glass-select.tsx#L39)可接受 ReactNode | [选项标签和空状态](../../../src/components/GlassSelect.vue#L14)使用字符串，触发器可定制 | 若需要头像、图标和副标题，增加可选的选项与空状态插槽，保留纯文本搜索和无障碍名称 |
| TabBar | [支持非受控状态](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/glass-tab-bar.tsx#L516)，自带面板保留机制 | [Vue 导航](../../../src/components/GlassTabBar.vue#L16)主要用 `v-model`，页面决定内容是否保留 | 先在示例中说明状态保存方式 |

## 渲染实现的主要差异

| 环节 | 上游机制 | 当前 Vue 与实际影响 |
| --- | --- | --- |
| 多组件绘制和复制 | [引擎](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/engine.ts#L3204)及[控件运行时](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/controls/glass/runtime.ts#L896)批量安排输出，使用帧缓冲复制后再写到各个画布 | [Vue 控件运行时](../../../src/components/upstream/controls/glass/runtime.ts#L954)主要按实例绘制和复制，可复用相同开关的输出。此前[直接扩大缓冲的试验](../controls-20261226/README.md#L80)增加占用并产生像素差异，与上游方案不同 |
| 稳定磨砂 | [按视图保留多份结果](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/engine.ts#L4008)，总像素有预算 | [Vue](../../../src/components/upstream/engine.ts#L3877)复用最近一次有效结果。[本地前后对照](../stages-10-15-20261227/11/README.md)单卡预处理 95 → 3 次，两卡交替 167 → 144 次，后者 GPU 计时未过改善门槛 |
| 着色器 | [按功能组合并复用兼容程序](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/engine.ts#L2782) | [Vue](../../../src/components/upstream/engine.ts#L2679)选择九套预设。双方都有异步编译。复杂页面的冷启动需要单测，过去的 [Select 预热试验](../latency-20261226/README.md)曾增加长帧 |
| 背景快照 | [弹层](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/glass-popup.tsx#L985)也能在背景失效后比较符合条件的绘制指令，覆盖部分文字与图标 | [Vue 普通图层](../../../src/components/upstream/snapshot-record.ts#L19)对文字和图片更保守，[弹层](../../../src/components/upstream/popup.ts#L1003)依赖快照保持有效。可先量化 Select 和 Menu 的重复采集与复制次数 |

[第十五阶段](../stages-10-15-20261227/15/README.md)里，当前 Vue 相对原始 Vue 的 Select 帧间隔 P99 从 50.72 降至 40.28 ms，同段交互累计画布复制从 56.10 升至 73.55 ms。两者衡量的环节不同，暂时不能归因于某个上游机制。

## 官网加载

上游[预渲染路由](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/vite.config.ts#L36)，按[页面和语言](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/scripts/docs-modules.ts#L35)输出内容及最近六条更新。Vue 已做[路由预加载](../../../src/site/route-preload.ts#L36)和示例源码懒加载，但[组件详情页](../../../src/site/ComponentView.vue#L7)仍引用整套文档及更新数据。

核对[终版构建记录](../stages-10-15-20261227/15/final-audit.json)与本地生产包，Select 路由的静态依赖包含 `ExamplePanel.vue_vue_type_script_setup_true_lang-Bfc4FBcV.js`，可在其中找到全部 27 个组件的中英文用法文字。另一个依赖 `component-updates-C02WprQZ.js` 含其他组件更新。这两个文件也包含必要内容，整包大小不能当作可节省的字节数。

**建议先按当前组件和语言拆分文档与更新。** 验证深链、语言切换、更新日志定位和弱网请求数。渲染侧先跟踪弹层复制与多卡交替，再决定是否增加显存预算或引入批量绘制。

## 保留 Vue 已有修复

核对时上游 [#187 可见性](https://github.com/bilalgursen/liquid-glass/pull/187)、[#185 跨域背景](https://github.com/bilalgursen/liquid-glass/pull/185)、[#184 离屏回收](https://github.com/bilalgursen/liquid-glass/pull/184)仍处于开放状态。Vue 已有[可见性与跨域隔离](../visibility-20261226/README.md)及[离屏回收](../offscreen-20261226/README.md)的独立实现。应保留同批使用最后一条通知、动态 Canvas 和视频重新检查、离屏宽限期与返屏保留帧。
