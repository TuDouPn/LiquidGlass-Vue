# GlassInput 错误状态扩展

2026-12-27，main 工作树，0.9.0。A 为 a58f2a88d65053f55ad84aa96d101c45d6d03950 加此前未提交的改动，包含第五项 Carousel。见[本项补丁](input.patch)。本次对照[上游已合入的 GlassInputError](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/glass-input.tsx#L313)，Vue 沿用 [GlassInput](../../../src/components/GlassInput.vue) 内置的 Field 与错误提示，保留原生事件和属性透传。

## 用法与边界

- [邮箱示例](../../../src/site/examples/input.vue)通过 errorMessages 的 valueMissing、typeMismatch 设置中英文提示。GlassInputErrorMessages 以 SDK 的 ValidityKey 为键。调用表单校验失败后，取第一个匹配的非空文案，未命中使用浏览器的 validationMessage，其语言由浏览器决定。
- [用户名示例](../../../src/site/examples/input-variants.vue)使用 patternMismatch，输入 alex 可模拟用户名被占用。error 由外部控制，优先级最高，初始存在时挂载即显示。它不调用 setCustomValidity，业务端仍需决定是否提交。
- errorHideAfter 默认 2000 ms，0 保持显示。errorClass 设置浮动提示的样式。进入时 error-shown-change 发出 true，开始退出时发出 false。提示可见时更换文案或再次校验失败会刷新计时，保留同一节点，避免重复播放进入动画。已经隐藏的错误在再次校验失败时重新显示。
- 浮层对辅助技术隐藏，SDK FieldError 提供独立的错误说明。校验失败后保留调用方 aria-describedby 并追加当前错误。自动隐藏只结束视觉提示。原生错误在更正、禁用或表单重置时清除。仅在原生错误存在时跟踪校验条件、文案和表单重置。
- 在多个原生约束同时失败时，建议按业务优先级排列 errorMessages 的键。长文案可以换行，需要在输入框下方留出空间。

## 生产包对照方法

[四轮计时明细](metrics.md)列出达到门槛的指标和主要交互数据。使用 Windows Chrome 新浏览器、本机 gzip 服务、393 × 780 模拟触屏、DPR 2、CPU 六倍降速、GPU 全速，每组 AB、BA、AB、BA。根据 [stats.mjs](../../kit/stats.mjs)，中位数差值须超过 A 的三倍 MAD 与中位数 5% 的较大值，且至少 80% 的配对同向，四轮即四对同向。

两组均使用原有邮箱示例与文档。各候选版本只替换 GlassInput.vue、GlassInputErrorPill.vue 与组件出口 index.ts。新增双语文案和用户名示例由官网检查单独覆盖。结果是完整组件页的指标。首次玻璃绘制可能来自其他控件，按下到绘制与帧时间戳均从首个 pointerdown 计算，并非字符显示延迟。错误组的首个按下目标是提交按钮。

- 普通输入组点输入框，等待 400 ms，依次输入 me@。检查三个键盘及三个输入事件，最终值为 me@。
- [校验组](errors.mjs)提交空值、输入 me、再次提交、补齐 @a.co 并成功提交。只在测试中阻止浏览器原生气泡拦截下一次点击。核对两次 invalid 的类型、两条浏览器文案、七个输入事件、三次点击和一次成功提交。两版均不配置本地化文案。新版会跟随输入更新错误，浏览器的未完成邮箱提示在本机多变化两次。
- [校验脚本](verify.mjs)复算每个样本的配对结果，检查交互、前台状态、配置、控制台、WebGL 和生产资源指纹。首次尝试启动校验组遇到端口尚未释放，未产生计时记录，释放后重启。

## 迭代记录

[初版普通输入](normal/ab.json)的单帧脚本耗时 P95 从 6.827 增至 8.258 ms，达到回退门槛。随后把错误复查与表单重置监听限定在已有原生错误期间。[中间版普通输入](final/ab.json)的脚本 P95 为 6.893 → 7.235 ms，未过门槛。纹理上传 6.60 → 7.25 ms、mipmap 生成 0.85 → 2.00 ms 均达到回退门槛。

[中间版校验](errors/ab.json)的脚本累计耗时 2534.85 → 2338.40 ms，帧间隔 P95 为 18.800 → 24.877 ms，P99 为 51.637 → 70.626 ms。检查输入事件附近的帧记录发现，在浏览器随按键更换错误文案时，旧提示会退出，同时新提示开始弹出。最终版复用提示节点，再做独立四轮对照。前 24 个样本单列，目录 final 是中间版普通输入，最终数据以 result 下的记录为准。

## 最终结果

[构建差异与模块体积](sizes.json)中 a 为基线，b、c 是前两版，d 为最终版。GlassInput 模块 JS 从 5714 增至 6066 字节 gzip，增加 352 字节。下表时间均为毫秒。

### 错误提示与修正

[汇总](result/errors/ab.json) · [A 逐轮](result/errors/a) · [B 逐轮](result/errors/b)

|指标|A|B|项目判定|
|---|---:|---:|---|
|首次按下到绘制|33.70|29.05|未过门槛|
|首次按下到后续帧时间戳|40.00|33.15|未过门槛|
|帧间隔 P95|18.953|18.800|未过门槛|
|帧间隔 P99|56.424|65.650|未过门槛|
|最大帧间隔|212.60|171.95|未过门槛|
|超过 25 ms 的帧间隔次数|26|25|未过门槛|
|每帧脚本 P95|7.750|7.843|未过门槛|
|脚本累计耗时|2535.35|2432.60|未过门槛|
|单次事件最长耗时|128|200|回退|

input.eventMax 是交互窗口内最长的 Chrome Event Timing 记录，包含事件处理及后续呈现等待。四对均增加。A 四轮分别为 120、120、144、136，B 为 176、176、224、224。B 前两轮的最长记录在首次提交附近，后两轮在补齐邮箱的键盘输入附近。没有单独隔离布局、辅助技术通知和绘制的贡献。首次按下到绘制未过门槛，不能据此忽略整段操作中的最慢事件。

额外观察从第一次键盘输入到下一次按下提交按钮之间结束的帧间隔。[中间版诊断](errors/editing.json)每轮超过 50 ms 的间隔为 4 次，[最终版诊断](result/errors/editing.json)每轮 2 次，两组各自的 A 均为 1 次。这段时间的长度受浏览器响应影响，属于事后定位数据。原版保留前次错误到下次提交，新版需要在编辑中显示最新提示，仍有额外成本。

### 普通输入

[汇总](result/normal/ab.json) · [A 逐轮](result/normal/a) · [B 逐轮](result/normal/b)

|指标|A|B|项目判定|
|---|---:|---:|---|
|首次按下到绘制|56.30|55.25|未过门槛|
|首次按下到后续帧时间戳|56.80|52.95|未过门槛|
|帧间隔 P95|18.800|18.750|未过门槛|
|帧间隔 P99|34.777|31.347|未过门槛|
|超过 25 ms 的帧间隔次数|9.5|7|未过门槛|
|每帧脚本 P95|6.987|6.787|未过门槛|
|脚本累计耗时|1216.55|1199.95|未过门槛|

两组最终样本共 16 个，全部通过有效性检查，未记录控制台和 WebGL 错误。普通组没有过门槛的指标。错误组只有单次事件最长耗时达到回退门槛。改动的收益在于错误匹配和提示状态管理，数据不足以说明输入更快。

## 功能验证与示例

完整构建通过，含 npm run check、35 个双语页面、117 个本地资源及组件库。[类型用例](consumer.ts)验证公开的 GlassInputErrorMessages、数值时长和布尔显隐回调。[组件库测试](check.mjs)挂载[独立表单](index.html)，覆盖 SSR 初始错误、原生校验标志优先级、动态修改提示、重复提交、外部错误、取消重置、表单重置、长文案、清空与禁用、减少动态效果及卸载清理。Chrome 无障碍树在提示消失后仍包含原有帮助及错误，显隐变化没有重复通知。原有[原生透传测试](../input-forward-20261227/check.mjs)也通过，含输入法合成、只读、表单与原生事件计数。

[官网检查](site.mjs)第一次发现切换语言会重新挂载输入示例，导致输入值和错误被清空。已让输入示例使用稳定的组件键，保留现有数据。开发站和生产站复测均通过，覆盖邮箱提示默认隐藏与重新提交、用户名持久提示、语言切换、修正后成功提交、源码与更新日志。错误提示位于输入框和提交按钮之间，未遮挡按钮。未测手机真机、Safari 或真实读屏软件。

[英文桌面截图](desktop.png) · [中文深色触屏截图](mobile.png) · [检查记录](checks.txt)

## 逐帧对照

使用固定时钟和 --wait-shaders 对普通邮箱输入录制 157 帧。[中间版](frames/strict.json)9 帧共 29 个像素不同。[最终版严格对照](result/frames/strict.json)3 帧静止画面完全一致，154 帧动画中第 92 帧截图有 3 个像素相差 1/255，同时该帧的画布哈希不同。[两次基线录制互比](result/frames/aa.json)有 4 帧共 12 个像素不同，但发生在其他帧。因此[双基线对照](result/frames/multi.json)仍保留第 92 帧差异。未达到完全逐像素一致。上述录帧未触发错误，新增错误形态另由组件与官网用例验证。

## 复测方法

```sh
npm run build
node node_modules/typescript/bin/tsc --strict --noEmit --moduleResolution Bundler --module ESNext --target ES2022 --skipLibCheck perf/results/input-error-20261227/consumer.ts perf/results/input-forward-20261227/consumer.ts
node perf/results/input-error-20261227/check.mjs
node perf/results/input-error-20261227/site.mjs http://127.0.0.1:5173
node perf/results/input-forward-20261227/check.mjs http://127.0.0.1:5173
node perf/results/input-error-20261227/verify.mjs
```

如需复测 A/B，在独立副本上反向应用 input.patch 得到 A，复制 A 后只将 [sizes.json](sizes.json) 的 files 三个组件文件更新到本项最终状态作为 B。分开构建两个生产包，依次运行下列命令。使用本机空闲的 5221 与 5222 端口，输出目录需独立于历史结果。

```sh
node perf/results/stages-10-15-20261227/tools/pair.mjs serve perf/out/recheck/a/dist perf/out/recheck/b/dist perf/out/recheck/errors perf/results/input-error-20261227/errors.mjs perf/out/recheck/errors
node perf/results/stages-10-15-20261227/tools/pair.mjs ab perf/out/recheck/a/dist perf/out/recheck/b/dist perf/out/recheck/normal input --outcomes
node perf/results/stages-10-15-20261227/tools/pair.mjs frames perf/out/recheck/a/dist perf/out/recheck/b/dist perf/out/recheck/frames perf/out/recheck/png --pages input
```
