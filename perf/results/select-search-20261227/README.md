# GlassSelect 非受控选择与富内容搜索

2026-12-27，Vue 0.9.0，基于 `main` 的 `a58f2a88d65053f55ad84aa96d101c45d6d03950` 和此前未提交的工作树。A 已包含 GlassInput 透传，B 加入本次 [GlassSelect 修改](../../../src/components/GlassSelect.vue)。[本次完整差异](select.patch)包含双语文档及示例。

## 使用与边界

- [非受控表单](../../../src/site/examples/select-uncontrolled.vue)省略 v-model，由 SDK 保存选择。defaultValue 指定初值，重置表单时回到默认项，没有默认值时回到空选。显式传入 null 表示受控空选。父组件可以拒绝切换。两种用法都可监听 update:modelValue。
- [主题示例](../../../src/site/examples/select-variants.vue)可搜索 label、group、选项插槽的文字和 keywords。输入「设备」可找到「跟随系统」，输入 qianse 可找到「浅色」。拼音和别名需要放进 keywords，组件不生成拼音。搜索利用 SDK 已渲染的选项文字，忽略 hidden 和 aria-hidden="true" 标记的装饰文字。纯图标或不在页面显示的数据应使用关键词。
- 默认触发器和自定义选项的可访问名称使用 label，表单提交 value。itemToLabel 可以单独设置选中值的显示文字。搜索使用 SDK 的文字匹配规则，保留名称高亮与分组。

## 测试设计

Windows 本地 Chrome，393 × 780 触屏模拟，DPR 2、CPU 六倍降速、GPU 全速。本机 gzip 服务，独立浏览器，AB、BA、AB、BA 四轮。两组各八个样本。按 [stats.mjs](../../kit/stats.mjs) 取中位数，差值须超过基线三倍中位绝对偏差与基线中位数 5% 中的较大值，且至少 80% 配对同向。四轮要求四对同向。

1. 配送示例从首次展开开始，触摸第二项，验证表单提交值为 express，触发器显示 Next-day delivery。记录首次展开与选择期间的页面开销。
2. [富内容搜索](rich.mjs)在输入之前打开主题列表，确认有三个选项。逐个键入 light，点击时检查查询文字和唯一可见的 Light，关闭后再次检查选中标签。两版使用相同查询，避免将 A 搜索无结果与 B 选中成功放在一起比较。新增副标题和别名由专项用例验证。该页只有三个选项，不能推断长列表或手机真机的性能。

富内容组的按键可能发生在已开始的动画帧内。[采样脚本](../../kit/probe.js#L46)使用动画帧时间戳减输入时间戳，初版出现过负数。保留原始记录，两批富内容组都不使用 input.toFrame 做判定。页面首次触摸到玻璃绘制与键入到玻璃绘制的起点不同，不能跨组比较。

## 初版和最终版

[初版配送](ab/ab.json)的最大帧间隔从 292.75 增至 352.55 ms，事件耗时最大值从 356 增至 428 ms，累计 GL 绘制耗时从 7.50 增至 8.10 ms，累计复制耗时从 58.00 增至 62.55 ms，均达到回退门槛。绘制次数与复制面积下降，不能由此推断响应加快。[初版富内容组](rich/ab.json)也出现上传次数、样式读取等开销上升。[初版截图及画布](frames/strict.json)共 191 帧一致。

初版逐行读取 SDK 的响应式选中状态。[最终版](selection.patch)在父组件已提供选中值时直接比较，只在非受控用法中读取行状态。复测使用两个相同目录结构的独立生产构建。[构建核对](builds.json)显示 219 份输入文件中仅 GlassSelect.vue 不同，28 个 CSS 文件逐字节相同。初版和复测的构建目录不同，公共 CSS 的收集范围也有差别，性能只在同一批次内部对照。

复测保留上轮官网示例，隔离新增示例的加载成本。最终测试包 GlassSelect 模块 gzip 从 2636 增至 2707 字节。另做的完整生产构建包含新示例及文档，移除依赖文件路径差异后，其 GlassSelect 模块与测试包一致。完整官网的新增代码量另计。

## 最终配送示例

[四轮统计](final/ab.json) · [A 逐轮记录](final/a) · [B 逐轮记录](final/b)。时间单位 ms。

| 指标 | A | B | 判定 |
| --- | ---: | ---: | --- |
| 加载阻塞时间 | 832 | 907.5 | 回退 9.1% |
| 页面首次玻璃绘制 | 2614.45 | 2648.80 | 未过门槛 |
| 按下到玻璃绘制 | 68.80 | 63.40 | 未过门槛 |
| 按下到后续帧 | 78.90 | 70.20 | 未过门槛 |
| 帧间隔 P95 | 35.98 | 38.49 | 未过门槛 |
| 帧间隔 P99 | 56.93 | 64.57 | 未过门槛 |
| 最大帧间隔 | 305.95 | 332.50 | 未过门槛 |
| 事件耗时最大值 | 400 | 416 | 未过门槛 |
| 脚本累计耗时 | 1752.65 | 1780.55 | 未过门槛 |
| 复制累计耗时 | 60.35 | 62.65 | 未过门槛 |

加载阻塞时间四轮均升高，A 依次为 820、804、844、852 ms，B 为 901、840、938、914 ms。采用[现有计时脚本](../../kit/measure.mjs)对页面首次内容绘制之后开始的长任务累加超过 50 ms 的部分。该指标覆盖整个页面，未能单独定位到选择框的某个操作。初版的最大帧间隔回退没有在这批达到门槛，但仍有三对增大，P99 也有四对增大，不能据此认为首次展开长帧已经解决。

## 最终富内容搜索

[四轮统计](final/rich/ab.json)及[各次输入记录](final/rich/)。每次都确认输入了五个字符，筛选出的唯一选项为 Light，选择后弹层关闭，触发器只显示 Light。

| 指标 | A | B | 判定 |
| --- | ---: | ---: | --- |
| 最大帧间隔 | 135.40 ms | 125.40 ms | 改善 7.4% |
| 累计 GL 绘制调用耗时 | 8.55 ms | 7.55 ms | 改善 11.7% |
| 累计纹理上传面积 | 1.136 MP | 1.436 MP | 回退 26.4% |
| 样式读取次数 | 399 | 434.5 | 回退 8.9% |
| 画布尺寸写入次数 | 30 | 32.5 | 回退 8.3% |
| 首个按键到玻璃绘制 | 50.10 ms | 56.40 ms | 未过门槛 |
| 帧间隔 P95 | 27.24 ms | 28.81 ms | 未过门槛 |
| 帧间隔 P99 | 75.85 ms | 69.99 ms | 未过门槛 |
| 脚本累计耗时 | 1400.90 ms | 1372.10 ms | 未过门槛 |
| 事件耗时最大值 | 220 ms | 200 ms | 未过门槛 |

MP 指百万像素，累计面积计入重复上传。GL 调用计时来自浏览器脚本侧，无法直接代表 GPU 执行时间。

在计时之外，用同一对生产包[逐字核对可见选项和面板高度](prefixes.json)。输入 l 时，A 只显示 Light，面板高 112 px。B 还匹配了禁用选项 Dark 的副标题 Unavailable，面板高 164 px。输入 li 后，B 也只显示 Light，高度回到 112 px。可见两版最终选择相同，中间的布局变化次数不同。B 多了一次收缩，应计入新搜索行为的成本，不能把上传面积增加全部归因于字符串匹配。该检查分开采样，每个字母等待 350 ms，未计入性能四轮。

## 功能验证

[构建及回归记录](checks.txt)包括 SSR、表单、筛选、禁用项、触摸和玻璃交互。8、40、80 项列表关闭后均解除滚动锁定。最终两组共 16 个样本均通过交互结果、前台、视口、控制台和 WebGL 检查。初版另有 16 个样本，未与最终结果混合。

[最终逐帧对照](final/frames/strict.json)在配送示例使用固定时钟、DPR 2、等待着色器就绪。3 帧静止和 188 帧操作的截图及画布哈希均相同。该结论只适用于两版共用的配送示例，新增的搜索结果和重置示例通过功能检查验证。

[独立组件用例](check.mjs)和[测试页面](index.html)覆盖无绑定初值、显式 null、受控拒绝、默认值变化与表单重置、重命名、分组、禁用项、空结果、大小写和重音、动态关键词、中文别名、紧凑模式与 SSR。保持查询不变时，删除和恢复关键词会更新过滤结果。选中和重置分别只触发一次对应的值变化。

[官网专项](site.mjs)和[原插槽回归](../select-slots-20261227/check.mjs)覆盖英文浅色键盘操作、中文深色触屏、清空和焦点恢复、代码展示、频率切换和表单重置。另检查[消费端类型](consumer.ts)、中英文 Markdown/TXT 以及两处更新记录。完整构建通过 35 个双语路由、117 个本地资源和库声明生成。Vite 仍提示部分脚本超过 500 kB。

## 复核

在仓库根目录运行以下命令。首条命令核对保存的原始采样、统计与录帧数据。网站检查使用实际启动的本地地址。

```sh
node perf/results/select-search-20261227/verify.mjs
npm run build
node perf/results/select-search-20261227/check.mjs
node node_modules/typescript/bin/tsc --noEmit --strict --skipLibCheck --module ESNext --moduleResolution Bundler --target ES2022 perf/results/select-search-20261227/consumer.ts
node perf/results/select-search-20261227/site.mjs http://127.0.0.1:5173
node perf/results/select-slots-20261227/check.mjs http://127.0.0.1:5173
node perf/kit/check-glass.mjs
```

重测时，在本次工作树的独立副本中反向应用 select.patch 得到 A。复制 A 为 B，再仅将 B 中的 src/components/GlassSelect.vue 替换为最终版本。两份官网在相同层级的独立目录构建，下面假定其产物位于 perf/out/recheck/a/dist 和 perf/out/recheck/b/dist。运行器会临时使用本机 5221、5222 端口。

```sh
node perf/results/stages-10-15-20261227/tools/pair.mjs ab perf/out/recheck/a/dist perf/out/recheck/b/dist perf/out/recheck/result select --outcomes
node perf/results/stages-10-15-20261227/tools/pair.mjs serve perf/out/recheck/a/dist perf/out/recheck/b/dist perf/out/recheck/result perf/results/select-search-20261227/rich.mjs perf/out/recheck/result/rich
node perf/results/stages-10-15-20261227/tools/pair.mjs frames perf/out/recheck/a/dist perf/out/recheck/b/dist perf/out/recheck/result/frames perf/out/recheck/png --pages select
```
