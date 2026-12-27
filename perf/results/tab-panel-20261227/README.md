# GlassTabBarPanel 内容管理与四轮对照

环境为 2026-12-27 的本地 `main` 工作树，版本 `0.9.0`，HEAD 为 `a58f2a88d65053f55ad84aa96d101c45d6d03950`。A 包含第七项和此前所有未提交的改动，B 在此基础上加入[本项改动](panel.patch)。只检出 HEAD 无法重建 A。

## 使用方式

在 [GlassTabBar](../../../src/components/GlassTabBar.vue) 的默认插槽中，为每个入口放置一个同值的 [GlassTabBarPanel](../../../src/components/GlassTabBarPanel.vue)。面板排在导航栏之前，内容不会随底部固定定位。未传面板时仍然使用导航地标和 `aria-current`。传入面板后，标签用 `aria-controls` 和 `aria-selected` 关联面板。方向键先移动焦点，按 Enter 或空格确认。拖动先预览，松开确认，取消手势时保留原内容。

- `v-model` 由父组件决定是否接受切换，传入 `null` 时没有选中项。省略时以 `defaultValue` 或第一个可用项初始化，本地选中项失效后回到可用项。
- 每个面板默认保留已挂载的内容。适合输入草稿和独立滚动区域。隐藏不会停止计时器或数据请求，可用面板插槽的 `active` 暂停任务。对不需要保留状态的重型内容可用 `:keep-mounted="false"`，只在选中时挂载内容，隐藏时仍保留关联的面板外壳。外部数据由父组件管理。
- [原音乐示例](../../../src/site/examples/tab-bar.vue)继续展示受控导航。[草稿示例](../../../src/site/examples/tab-bar-variants.vue)展示自主选择、三个保留草稿的面板和一个离开时清空的面板。

## 对照方法

同一台 Windows 设备，Chrome 模拟 393 × 780 触屏，DPR 2，CPU 六倍降速，GPU 全速。使用 ANGLE D3D11 和 NVIDIA GeForce RTX 5060 Ti。两组均按 AB、BA、AB、BA 测四轮。使用[相同的触摸步骤](../../fixtures/tabs/scenarios.mjs)和[生产构建测试工具](../../kit/tabs.mjs)，先按当前项让透镜完成首次绘制，再从 Week 出发，点击 Month、Day，最后拖到 Year。检查选中顺序、停止动画后的状态和错误记录。计时主要反映预热后的操作，无法推断手机真机、冷启动、内存或功耗。

1. [原有导航](final/legacy/tab-bar.json)使用原有受控导航栏，两端都没有内容面板。
2. [内容切换](final/panels/tab-bar.json)使用[同一份页面内容](fixture.js)。A 在外部使用 Vue 的 `v-show`，B 使用四个默认保留内容的面板。两组都绑定 `modelValue`，并核对最终只有 Year 可见。

下表列出中位数。按 [stats.mjs](../../kit/stats.mjs) 判定，绝对差值须超过基线三倍中位绝对偏差与基线中位数 5% 两者中的较大值，并有至少 80% 的配对同向，四轮即要求四对同向。

| 指标 | 纯导航 A → B | 手写 v-show → GlassTabBarPanel |
| --- | ---: | ---: |
| 按下到绘制 | 24.65 → 29.70 ms | 29.10 → 31.75 ms |
| 按下到下一帧 | 8.40 → 11.55 ms | 11.00 → 12.90 ms |
| 帧间隔 P95 | 14.16 → 14.29 ms | 14.50 → 14.55 ms |
| 最大帧间隔 | 71.45 → 74.45 ms | 69.55 → 75.25 ms |
| 超过 25 ms 的帧间隔 | 6 → 5.5 次 | 7.5 → 7.5 次 |
| 脚本累计耗时 | 2847.70 → 2824.05 ms | 2868.60 → 2889.85 ms |
| 复制累计耗时 | 264.80 → 260.95 ms | 256.65 → 257.80 ms |

两组最终 16 个样本均有效，未发现控制台或 WebGL 错误。没有指标达到改善或回退门槛。纯导航和面板组按下到下一帧的中位数分别增加 3.15 和 1.90 ms，仍需关注。[构建大小](sizes.json)按本地生产测试页面计算。纯导航增加 378 字节 gzip JS，面板组增加 770 字节 gzip JS 和 21 字节 gzip CSS。两组测试页面的依赖不同，只在各自的 A、B 之间比较。

## 初版与复测

[初版纯导航](legacy/tab-bar.json)没有达到门槛的变化。[初版面板](panels/tab-bar.json)中，超过 25 ms 的间隔从 6.5 次增到 8.5 次，四对均增加，超过门槛。初版在透镜预览期间重复执行面板插槽。最终版在父层生成面板节点，预览状态只参与导航栏渲染。复测中两边均为 7.5 次。两批基线有波动，无法将长帧变化完全归因于插槽调用。

在不计时的[预览专项](preview.mjs)里，浏览器在两版测试页面的插槽入口加了计数器。按住 Week，依次滑过 Month、Year、Month、Day，再取消手势。两版从始至终都显示 Week，未提交任何切换。[计数记录](preview.json)显示，初版额外调用了 6 次默认插槽，最终版额外调用了 0 次。该数据只描述这次拖动中的面板插槽调用。

## 视觉与功能

- [构建及回归结果](checks.txt)包括 `npm run build`、组件库 SSR、Tab Bar 专项和玻璃交互回归。35 个双语路由与 117 个本地资源核验通过。Vite 仍提示官网入口脚本压缩前为 642.65 kB，超过 500 kB 提示阈值。
- [初版逐帧记录](frames/detail.json)与[最终版逐帧记录](final/frames/strict.json)使用同一份 A 录制，固定时钟、DPR 2、等待着色器就绪。每版 3 帧静止和 250 帧操作的画布哈希均与 A 相同。初版有 9 帧截图共 28 个像素不同，最终版有 8 帧截图共 29 个像素不同。
- [基线复录](final/frames/baselines.json)自身有 4 帧共 11 个像素不同，最大通道差为 1。[双基线对照](final/frames/multi.json)仍有 7 帧共 27 个像素不同，最大单通道差为 5/255。静止画面一致，动画截图未达到逐像素一致。
- [浏览器检查](check.mjs)覆盖父组件拒绝变更、显式空值、键盘手动确认、触屏预览和取消、禁用项、动态重排与删除、草稿和滚动位置保留、内容卸载。官网生产包及开发版均测试了桌面英文、移动端中文深色与减少动态效果，核对主示例、面板示例、API、更新记录和示例源码。测试覆盖实际交互与 DOM 关联，未使用屏幕阅读器。

## 复核

从仓库根目录运行 `node perf/results/tab-panel-20261227/verify.mjs` 可核对两批逐轮数据、判定结果和录帧记录。[SSR 检查](ssr.mjs)直接使用 `npm run build` 生成的组件库。浏览器专项见 [check.mjs](check.mjs)。

若要重新计时，请在第八项完成时的源码副本中反向应用 `panel.patch` 得到第七项源码，放入 `perf/out/recheck/before`。以下命令在原仓库根目录运行，输出目录需为空。运行器会临时使用本机 5221、5222 端口。

```sh
node perf/kit/tabs.mjs build perf/out/recheck/legacy-a perf/out/recheck/before
node perf/kit/tabs.mjs build perf/out/recheck/legacy-b
node perf/results/stages-10-15-20261227/tools/pair.mjs tabs perf/out/recheck/legacy-a perf/out/recheck/legacy-b perf/out/recheck/legacy tab-bar
node perf/results/tab-panel-20261227/build.mjs perf/out/recheck/a perf/out/recheck/before
node perf/results/tab-panel-20261227/build.mjs perf/out/recheck/b
node perf/results/stages-10-15-20261227/tools/pair.mjs tabs perf/out/recheck/a perf/out/recheck/b perf/out/recheck/panels tab-bar
node perf/results/stages-10-15-20261227/tools/pair.mjs frames perf/out/recheck/a perf/out/recheck/b perf/out/recheck/frames perf/out/recheck/png --tabs --pages tab-bar
```
