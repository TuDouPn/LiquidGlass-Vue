# GlassInput 原生属性与事件透传

2026-12-27，Vue 0.9.0 工作树。A 为第八项 TabBarPanel 完成后的生产包，B 在同一份工作树上更新了输入框、邮箱示例和中英文说明。两者均基于 `main` 的 `a58f2a88d65053f55ad84aa96d101c45d6d03950` 和之前未提交的改动。见[本次改动](input.patch)及[生产资源清单](final/builds.json)。

## 行为与验证

- [GlassInput](../../../src/components/GlassInput.vue) 将额外属性和 DOM 监听器交给内部的 SDK Input。原生事件的 currentTarget 是输入框。`class` 仍作用于玻璃外层，`inputClass` 和 `style` 作用于输入框。`size` 控制玻璃尺寸。值由 v-model 管理，额外传入的 value 或 defaultValue 不覆盖当前模型。原生 readonly 和 readOnly 均会禁用编辑并隐藏清空按钮。
- [官网示例](../../../src/site/examples/input.vue)使用邮箱自动填充、邮箱键盘、254 字符限制和 Escape 清空。组字期间按 Escape 不清空。通过模型观察值变化，以便输入、清空或按 Escape 后撤掉提交成功提示。
- [专项脚本](check.mjs)通过[独立页面](index.html)挂载 dist-lib 产物。一次粘贴式输入后失焦，原生 focus、input、change、blur 各触发一次，模型更新一次。另检查动态 ID、属性与事件移除、长度限制、表单值、模式验证、只读和禁用、清空后焦点及 Chrome 输入法合成事件。SSR 检查自定义 ID 与标签匹配。浏览器示例覆盖桌面英文浅色和模拟触屏中文深色。
- [消费端类型用例](consumer.ts)验证原生属性和事件类型，以及必传的 modelValue 和玻璃尺寸。未测试实际手机软键盘、密码管理器或 Safari。

## A/B 方法

使用本机 gzip 服务，Chrome 模拟 393 × 780 触屏、DPR 2、CPU 六倍降速、GPU 全速。每个样本使用新浏览器，四轮顺序为 AB、BA、AB、BA。在两版相同的邮箱位置点击，等待 400 ms 后逐字输入 `me@`。每个样本核对可见性、视口、3 个 keydown、3 个 input、最终值、控制台与 WebGL。该场景测量完整页面的加载与输入成本，清空、提交和输入法由专项脚本独立检查。

按 [stats.mjs](../../kit/stats.mjs) 比较中位数。差值须超过基线中位数 5% 与三倍中位绝对偏差中的较大值，且至少 80% 的配对方向一致，四轮即需四对同向。未过门槛不能证明两版相等。

## 最终四轮结果

[汇总](final/ab.json) · [A 逐轮数据](final/a) · [B 逐轮数据](final/b)。时间单位 ms。

| 页面指标 | A | B | 项目判定 |
| --- | ---: | ---: | --- |
| 页面首次玻璃绘制 | 3095.40 | 2781.85 | 改善 10.1% |
| 按下事件时间戳至探针收到事件 | 10.70 | 7.95 | 改善 25.7% |
| 按下到绘制 | 52.90 | 43.25 | 未过门槛 |
| 按下到后续帧 | 54.20 | 42.45 | 未过门槛 |
| 交互帧间隔 P95 | 14.207 | 14.313 | 未过门槛 |
| 交互帧间隔 P99 | 27.654 | 23.697 | 改善 14.3% |
| 超过 25 ms 的间隔次数 | 6 | 3.5 | 减少 41.7% |
| 交互脚本累计耗时 | 1127.15 | 1105.75 | 未过门槛 |
| 交互 WebGL 绘制次数 | 433 | 435 | 未过门槛 |
| 交互 uniform 更新次数 | 960 | 964.5 | 未过门槛 |

四项达到改善门槛，无指标达到回退门槛。首次玻璃绘制可能来自页面内其他控件。按下到后续帧四对均变短，但差值 11.75 ms 小于 23.25 ms 的统计门槛。不同批次的 A 也有波动，且 B 同时更新了示例与文档，因此不将页面改善归因于属性透传本身。此次改动的直接收益是表单功能恢复。

## 初版记录

[初版四轮](ab/ab.json)的交互窗口中，WebGL 绘制从 426.5 次增加到 492 次，uniform 更新从 952.5 次增加到 1008 次，均达到回退门槛。输入到绘制、输入到下一帧和帧间隔 P95 未达到变化门槛。[初版录帧](frames/strict.json)中有 5 帧不同，合计 15 个像素，单通道最大差 1/255。初版在 SSR 输出自定义输入框 ID 时，SDK 会等到挂载才修改标签的 for，最终版改为首次渲染即关联。两批使用同一份 A 生产包，分别计时。

## 逐帧对照

独立录帧使用固定时钟、DPR 2 和 `--wait-shaders`。初版与最终版的 157 帧截图和画布哈希完全一致。[最终版与 A 直接对照](frames/final.json)中，3 帧静止画面相同，154 帧交互中有 5 帧不同，每帧 3 个像素，最大单通道差 1/255。[A 自身复录](frames/aa.json)也有 7 帧相同量级的波动。[双基线对照](frames/multi.json)中，最终版 157 帧的截图和整组画布哈希均能匹配至少一套基线的对应帧。

## 构建大小

最终 `npm run build` 通过。35 个双语页面和 117 个本地资源通过静态核验，dist 下 403 份文件与 B 测试包逐字节一致。[生产包专项结果](checks.txt)和消费端类型检查均通过。

见[资源字节数和哈希](sizes.json)。官网的 GlassInput 模块 gzip 从 5554 到 5713 字节，增加 159 字节。示例脚本增加 75 字节，包含双语文档和更新记录的 HTML 增加 776 字节。这些是对应模块的大小，不能直接当作整个 npm 包的体积变化。

## 复核方式

在项目根目录运行以下命令。离线复核不需要原始 PNG。运行专项脚本前先构建组件库并启动官网生产预览，最后一个参数换成实际地址。

```sh
node perf/results/input-forward-20261227/verify.mjs
npm run build
node node_modules/typescript/bin/tsc --strict --noEmit --moduleResolution Bundler --module ESNext --target ES2022 --skipLibCheck perf/results/input-forward-20261227/consumer.ts
node perf/results/input-forward-20261227/check.mjs http://127.0.0.1:5222
```

重测时，从本次 B 的独立源码副本中反向应用 `input.patch` 得到 A。分别构建两版，放到 `perf/out/recheck/a`、`perf/out/recheck/b`。运行器会在本机 5221 和 5222 临时启动服务。

```sh
node perf/results/stages-10-15-20261227/tools/pair.mjs ab perf/out/recheck/a perf/out/recheck/b perf/out/recheck/ab input --outcomes
node perf/results/stages-10-15-20261227/tools/pair.mjs frames perf/out/recheck/a perf/out/recheck/b perf/out/recheck/frames perf/out/recheck/png --pages input
```
