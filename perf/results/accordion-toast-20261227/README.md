# Accordion 与 Toast 国际化、键盘操作和焦点管理

2026-12-27，`main` 工作树，版本 0.9.0。基线为 `a58f2a88d65053f55ad84aa96d101c45d6d03950` 加此前未提交的改动，包含 Dialog 异步操作。[本项差异](components.patch)涵盖组件、示例、双语文档及更新记录。

## 行为与边界

- [GlassAccordion](../../../src/components/GlassAccordion.vue) 的 labels 支持 previous、next、close。控制按钮使用稳定的方向标识，翻译变化不再影响按钮身份。上下方向键、Home 和 End 移动焦点，跳过禁用项。展开的胶囊使用面板作为焦点目标。到达首尾时，原操作按钮变为禁用，焦点移到新面板。关闭或按 Escape 时回到标题。嵌套输入框的方向键保持原有用途。
- [GlassToaster](../../../src/components/GlassToaster.vue) 的区域名称按 aria-label、labels.region、title、默认中文的顺序取值。单条通知的关闭、列表收起和清空使用 labels.close、labels.less、labels.clear。普通和紧急通知沿用 UI SDK 的播报机制，不额外创建第二个播报区域。pendingAnnouncement 用于操作或关闭按钮等待超过一秒的提示。
- 默认按 F6 进入通知区，再按一次返回。shortcut 支持替换或用 null 禁用。收起后，后排通知通过 inert 退出焦点顺序和无障碍树。收起时将焦点交给最前面的通知，可以按 Enter 或空格重新展开。清空前先把焦点移交给通知列表，让 SDK 将焦点还给进入通知区前的控件。
- 官网主示例沿用 F6，另一个通知示例使用 F8。切换语言时保留手风琴状态和已有的通知实例，翻译标题与控件名称。消息正文由发送方提供，已有消息保留发送时的文字。库本身不读取网站语言设置，调用方负责传入翻译。

## 验证范围

[独立组件用例](check.mjs)使用[组件库生产包测试页面](index.html)。通过 Chrome 无障碍树查看面板、按钮和通知区名称，检查中英文原地更新、禁用项跳过、胶囊与多选卡片、关闭后的焦点恢复、新通知到达时保留既有焦点、F6/F8、禁用快捷键、收起与清空、普通和紧急播报区域、异步操作提示、不可关闭通知及 SSR。[类型用例](consumer.ts)验证两个公开标签类型及组件属性。

[官网用例](site.mjs)验证英文桌面、中文深色触屏、减少动态效果、切换语言时保持已展开内容和正在显示的通知。初版在减少动态效果下关闭胶囊时，标题处于短暂的隐藏状态，浏览器将焦点退回 body。最终版通过 motion-reduce:transition-none 禁用标题过渡。开发版和完整生产构建已通过复测。验证覆盖浏览器 DOM、焦点和无障碍树，没有使用真实屏幕阅读器、手机真机或 Safari。

[完整构建和专项结果](checks.txt)包括 35 个双语页面、117 个本地资源与组件库。另核对了 Accordion 和 Toast 的中英文 Markdown 和 TXT 导出。Vite 仍提示部分脚本超过 500 kB。第一次玻璃回归检查与录帧同时运行，在 TabBar 图标像素检测超时。停下其他浏览器操作后单独重跑原命令，全部通过，未放宽断言。未能确定首次超时原因。

## 性能方法

本机 gzip 服务，Windows Chrome 新浏览器，393 × 780 模拟触屏、DPR 2、CPU 六倍降速、GPU 全速。每组 AB、BA、AB、BA 四轮。A 和 B 在同一层级的独立目录生成生产包，保留相同示例与文档，仅替换组件库输入。官网双语内容和演示的新增体积另计。见[构建差异和模块大小](sizes.json)。最终 Accordion 模块 gzip 增加 398 字节，包含 Toast 的网站入口脚本增加 219 字节。

- Accordion 依次触摸两个问题，核对操作结束后第一项关闭、第二项打开。
- Toast 连续触发两条归档通知，核对队列条数和消息内容。
- 两组均检查前台状态、视口、两次真实按下、绘制记录、WebGL 上下文和控制台。用 [stats.mjs](../../kit/stats.mjs) 的中位数及判定。差值必须超过基线的三倍中位绝对偏差与 5% 中的较大值，并且四对同向。未过门槛不代表性能完全相同。

## 首轮两组对照

[统计和逐轮结果](ab/ab.json) · [A](ab/a) · [B](ab/b)。16 个样本均通过交互和错误检查。下表为达到门槛的项目。

| 场景 | 指标 | A | B | 判定 |
| --- | --- | ---: | ---: | --- |
| Accordion | 页面最大内容绘制 | 2180 ms | 1700 ms | 改善 |
| Accordion | 空闲动画回调次数/秒 | 59.04 | 47.84 | 减少 |
| Accordion | 交互脚本耗时 P95 | 87.34 ms | 44.28 ms | 改善 |
| Accordion | 纹理上传累计耗时 | 66.55 ms | 51.50 ms | 改善 |
| Accordion | 帧缓冲离屏着色面积 | 6.079 MP | 9.404 MP | 回退 |
| Toast | mipmap 生成调用累计耗时 | 1.15 ms | 0.60 ms | 改善 |

离屏着色面积按绑定帧缓冲时的绘制区域累加，MP 表示百万像素，包含重复绘制。它衡量绘制工作量，无法直接推算显存、GPU 时间或帧率。Toast 按下到后续帧从 57.30 到 46.65 ms，P95 帧间隔从 35.53 到 36.69 ms，最大帧间隔从 234.40 到 237.60 ms，均未过门槛。Toast 的 0.55 ms 收益较小，无法推断实际操作明显变快。

[首轮逐帧对照](frames/strict.json)使用 DPR 2、固定时钟和已就绪的着色器。Toast 215 帧截图及画布哈希相同。Accordion 203 帧截图相同，f6 的三张 180 × 186 画布哈希有差异。录帧独立于真实时间测量。

## 焦点修复后的 Accordion 复测

两次 Accordion 对照使用相同的基线。候选版之间仅给手风琴标题增加减少动态效果时的过渡禁用类，两个候选包的 29 份 CSS 哈希一致，Toast 源码相同。性能测试使用普通动画模式，减少动态效果由触屏功能测试覆盖。

[第二轮 A 原始记录](final-accordion/a/accordion@2x-01.json)中 DocsLayout 脚本请求出现 ERR_NO_BUFFER_SPACE，尽管交互完成，仍剔除了这对样本。[原统计](final-accordion/ab.json)仅供追踪。使用[补测脚本](repeat.mjs)和相同产物，按 BA 顺序重新录制完整一对，替换该轮的 [B](final-accordion/repeat-1/b.json) 与 [A](final-accordion/repeat-1/a.json)。另外三对保留[原始 A](final-accordion/a) 和[原始 B](final-accordion/b)。[最终统计](final-accordion/repeat-1/ab.json)和 Toast 首轮合计 16 个样本，全部完成交互，未记录控制台或 WebGL 错误。

| Accordion 指标 | A | B | 判定 |
| --- | ---: | ---: | --- |
| 事件时间戳到 window 捕获监听器 | 10.25 ms | 14.45 ms | 回退 |
| 按下到绘制 | 33.65 ms | 41.70 ms | 回退 |
| 按下到后续帧 | 33.80 ms | 44.90 ms | 回退 |
| 画布复制累计耗时 | 142.85 ms | 155.60 ms | 回退 |
| 帧间隔 P95 | 93.61 ms | 100.12 ms | 未过门槛 |
| 最大帧间隔 | 400.10 ms | 428.20 ms | 未过门槛 |
| 超过 25 ms 的间隔次数 | 33.5 | 33 | 未过门槛 |
| 交互脚本耗时 P95 | 63.31 ms | 73.00 ms | 未过门槛 |
| 纹理上传累计耗时 | 52.35 ms | 58.45 ms | 未过门槛 |
| 离屏着色面积 | 7.247 MP | 6.542 MP | 未过门槛 |

四个回退指标都是四对同向。[捕获监听器](../../kit/probe.js#L286)在组件处理事件前记录 input.seen，另两项输入时间也从同一按下事件的时间戳起算，三者不能相加。首轮和复测的基线波动较大，现有证据不足以将延时直接归因于键盘处理或特定渲染代码。应优先保留焦点修复，单独检查首次输入等待和复制成本。

[最终严格对照](final-accordion/pixels.json)中，Accordion 的 203 帧中有 5 帧画布哈希不同，截图共 283 个像素不同，最大单通道差为 1/255。[A 自身复录](final-accordion/baselines.json)有 2 帧不同，共 434 个像素也仅差一个色阶。[双基线复核](final-accordion/multi.json)后，仍有 4 帧画布哈希未匹配，截图剩余 3 个像素差 1/255。未实现全部帧严格相同。Toast 组件在复测前后未变化，沿用 215 帧对照。

## 复核

在仓库根目录运行以下命令。离线复核不依赖临时 PNG。官网用例最后一个参数使用实际服务地址。

```sh
node perf/results/accordion-toast-20261227/verify.mjs
npm run build
node perf/results/accordion-toast-20261227/check.mjs
node node_modules/typescript/bin/tsc --strict --noEmit --moduleResolution Bundler --module ESNext --target ES2022 --skipLibCheck perf/results/accordion-toast-20261227/consumer.ts
node perf/results/accordion-toast-20261227/site.mjs http://127.0.0.1:5173
node perf/kit/check-glass.mjs
```

如需重测，在本次工作树的独立副本上反向应用 components.patch 得到 A，再将 A 复制为 B，仅用最终版替换 sizes.json 中列出的四个文件。分别构建。以下假定两版生产目录在 perf/out/recheck/a/dist 和 perf/out/recheck/b/dist。运行器会临时使用本机 5221、5222 端口。

```sh
node perf/results/stages-10-15-20261227/tools/pair.mjs ab perf/out/recheck/a/dist perf/out/recheck/b/dist perf/out/recheck/result accordion,toast --outcomes
node perf/results/stages-10-15-20261227/tools/pair.mjs frames perf/out/recheck/a/dist perf/out/recheck/b/dist perf/out/recheck/frames perf/out/recheck/png --pages accordion,toast
```
