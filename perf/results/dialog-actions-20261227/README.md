# GlassDialog 异步操作与自适应按钮布局

2026-12-27。A 为 Select 非受控和富内容搜索完成后的本地工作树，B 加入 [Dialog 组件改动](dialog.patch)。基于 `main` 的 `a58f2a88d65053f55ad84aa96d101c45d6d03950` 及此前未提交的改动，版本为 0.9.0。只检出该提交无法重建 A。

## 行为

- 内置确认按钮使用 `:confirm-action="save"` 或 `@confirm="save"`，前者优先。回调须返回实际的 Promise。成功后请求关闭，抛错或拒绝时停留在原弹窗，发出 `action-error`，通过 `errorLabel` 或 `#error` 显示可重试提示。普通返回值（含 false）会立即请求关闭。
- 等待状态交由 UI SDK 处理。正在执行的按钮保留焦点，带有 aria-busy 和 aria-disabled。重复操作、Esc 和遮罩点击无法关闭。父组件仍能改变 v-model，旧操作完成时不会关闭重开的弹窗或在新弹窗中显示旧错误。关闭不会取消调用方发出的网络请求。
- 原 `#actions` 插槽继续替换整个默认底栏。自定义操作可组合 [GlassDialogFooter](../../../src/components/GlassDialogFooter.vue) 与 [GlassDialogClose](../../../src/components/GlassDialogClose.vue)，按取消、次要、主要的顺序编写。默认使用 CSS 自动布局，无需监听窗口变化或在 JavaScript 中测量标签。纵排时主要操作在上，取消在下，DOM 顺序保持不变。警告弹窗优先聚焦第一项。
- [官网示例](../../../src/site/examples/dialog-variants.vue)用 800 ms 的本地延迟模拟保存。留空保存可复现失败，输入文字后可以重试。危险操作只清空当前示例中的草稿。

## 布局实测

[320 px 触屏对照](geometry.json)使用原有表单弹窗，等待开场结束后给两版确认按钮换上相同英文长文案。数据单位为 CSS px，溢出量取 scrollWidth 减 clientWidth。[测量脚本](geometry.mjs)在计时窗口外运行。

| 场景 | A | B |
| --- | --- | --- |
| 两个短按钮 | 并排，每个 124 × 48 | 位置与尺寸不变 |
| Save and share release notes | 并排，确认按钮文字溢出 46 px | 纵排，每个 258 × 48，溢出 0 px |

[组件库独立测试](check.mjs)使用[不带官网样式的页面](index.html)。桌面和 320 px 触屏各测七种布局，包括不带空格的长单词、单按钮、强制横排与纵排。[尺寸记录](layouts.json)保留按钮边界。独立测试还覆盖失败重试、拒绝重复提交、强制关闭后再打开、卸载后的异常、同步异常、警告弹窗初始焦点、自定义插槽和长正文。

## A/B 方法

两版均为本地生产构建，保持原示例和文档相同。[源文件差异及模块大小](sizes.json)按组件单独统计。完整官网另行加入新示例和双语说明。B 的 GlassDialog 模块比 A 多 764 字节 gzip JS，新增底栏样式为 271 字节 gzip CSS。这些数字不代表整个应用的增量。

Windows Chrome，393 × 780 模拟触屏、DPR 2、CPU 六倍降速、GPU 全速。每轮开启新浏览器，按 AB、BA、AB、BA 四对交替。点击主示例按钮，等待 1600 ms，用 Escape 关闭并验证焦点返回。此场景衡量原用法的开合开销。异步保存和窄屏场景单独验证，未将示例中人为加入的等待时间计作性能。

比较使用 [stats.mjs](../../kit/stats.mjs) 的中位数。差值须超过基线中位数 5% 与三倍中位绝对偏差中的较大值，且至少 80% 配对同向，四轮即要求四对同向。每批只比较本批基线。未通过门槛不等同于两者性能相同。

## 最终四轮结果

[统计](result/ab.json) · [A 逐轮数据](result/a) · [B 逐轮数据](result/b) · [产物清单](result/builds.json)。单位为 ms。

| 指标 | A | B | 项目判定 |
| --- | ---: | ---: | --- |
| 页面首次内容绘制 FCP | 814 | 1032 | 回退 26.8% |
| 页面最大内容绘制 LCP | 1780 | 1968 | 未过门槛 |
| 页面首次玻璃绘制 | 4482.95 | 4688.10 | 未过门槛 |
| 输入到绘制 | 40.70 | 42.05 | 未过门槛 |
| 输入到后续帧 | 45.10 | 47.90 | 未过门槛 |
| 交互帧间隔 P95 | 12.60 | 12.59 | 未过门槛 |
| 交互帧间隔 P99 | 43.52 | 46.56 | 未过门槛 |
| 最大帧间隔 | 137.50 | 159.40 | 未过门槛 |
| 交互脚本累计耗时 | 1178.55 | 1223.30 | 未过门槛 |
| 交互复制累计耗时 | 79.30 | 78.60 | 未过门槛 |

8 个最终计时样本均完成输入、关闭和焦点恢复，无 WebGL 或控制台错误。FCP 四对依次为 856 → 1052、772 → 1148、872 → 880、760 → 1012。中位数差为 218 ms，超过 144 ms 的门槛。两版预渲染文档均有 3 个直接引用的样式表和 8 个模块预加载项。该指标在弹窗打开前就已记录，目前没有将回退定位至某个具体模块。LCP 有三对变慢，未达到一致性要求。没有达到门槛的交互改善或回退。

## 迭代记录

[初版计时](ab/ab.json)未发现达到门槛的变化。[首次录制](frames/details.json)中，213 帧画布相同，但 41 帧截图有差异，共 13195 个像素，集中在动画中的按钮边缘。单独[取消内层圆角](frames/no-round-diff.json)没有消除差异。第二次尝试把底栏移出滚动容器，[仍有 41 帧不同](frames/final.json)，独立组件库的长正文测试还发现页面没有全局 border-box 时内边距会增加弹窗尺寸。

第三版让弹窗自行采用 border-box，普通提示保留原来的直接布局，只有表单和错误反馈使用单独的滚动区。按钮边缘恢复一致，[说明文字仍有 28 帧共 98 个像素不同](frames/b3.json)。最终版去掉了说明文字单独的滚动裁剪。各版比较共用同一份 A 的固定时钟录制。

**[最终版严格逐帧对照](result/pixels.json)全部通过。** 原有单按钮示例 3 帧静止和 210 帧交互的截图与整组画布哈希均匹配，没有放宽像素阈值。录制使用 DPR 2、固定时钟及 `--wait-shaders`，不用于比较冷启动时间。新增的表单与三按钮示例用[网站专项](site.mjs)验证，未与旧示例做像素对照。

[完整构建与回归检查](checks.txt)通过。覆盖中英文、深浅色、桌面键盘、移动触屏、SSR、[消费端类型](consumer.ts)和 WebGL 回归。网站构建核验了 35 个双语页面与 117 份本地资源。Vite 仍提示部分脚本压缩前超过 500 kB。未在真机或 Safari 上测试。

## 复核

在仓库根目录运行以下命令。第一条命令离线检查采样、布局和录帧记录。运行官网专项前启动开发服务并使用实际地址。

```sh
node perf/results/dialog-actions-20261227/verify.mjs
npm run build
node perf/results/dialog-actions-20261227/check.mjs
node node_modules/typescript/bin/tsc --strict --noEmit --moduleResolution Bundler --module ESNext --target ES2022 --skipLibCheck perf/results/dialog-actions-20261227/consumer.ts
node perf/results/dialog-actions-20261227/site.mjs http://127.0.0.1:5173
node perf/kit/check-glass.mjs
```

重测时，在当前工作树的独立副本里反向应用 dialog.patch 得到 A，复制 A 后仅替换 sizes.json 列出的五个组件库输入文件得到 B。分别构建两版。下面假设生产包位于 perf/out/recheck/a/dist 和 perf/out/recheck/b/dist，运行器临时使用 5221、5222 两个本机端口。

```sh
node perf/results/stages-10-15-20261227/tools/pair.mjs ab perf/out/recheck/a/dist perf/out/recheck/b/dist perf/out/recheck/result dialog --outcomes
node perf/results/stages-10-15-20261227/tools/pair.mjs serve perf/out/recheck/a/dist perf/out/recheck/b/dist perf/out/recheck/result perf/results/dialog-actions-20261227/geometry.mjs
node perf/results/stages-10-15-20261227/tools/pair.mjs frames perf/out/recheck/a/dist perf/out/recheck/b/dist perf/out/recheck/frames perf/out/recheck/png --pages dialog
```
