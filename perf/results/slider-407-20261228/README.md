# Slider 拖动与复制 · Vue #17 和 React 4.0.7

2026-12-28 · M4 Pro · Chrome 159 / Metal · 393 × 780 触屏模拟、DPR 2、CPU 降速 6 倍、GPU 全速

**单滑块和八滑块的拖动延迟均降低。** 八滑块联动时，页面收到事件到目标画布更新从 8.23 降至 4.33 ms。合并复制让主线程复制耗时四轮都下降，但差值未超过基线波动门槛，且增加了 GPU 成本。单滑块连续拖动仍比上游慢 2.05 ms。

[四轮中位数](tables.md) · [逐轮数据](rounds.csv) · [波动与判定](stats.json) · [原始样本](samples.tar.gz) · [官网测试](site/site.json)

## 同一手势的三方对照

时间单位为 ms，箭头表示从本次优化前的 Vue 到新 Vue。上游使用同轮实测结果。每个场景按四轮中位数比较。

| 场景和指标 | 原 Vue → 新 Vue | 上游 | 结论 |
|---|---:|---:|---|
| 单滑块首次玻璃绘制 | 254.85 → 226.25 | 314.40 | 新 Vue 较两版都快 |
| 单滑块按下到复制 | 15.20 → 17.50 | 27.80 | 与原 Vue 差异未过门槛，比上游快 |
| 单滑块移动到复制 | 28.93 → 27.40 | 25.35 | 降低 5.3%，仍慢于上游 |
| 单滑块移动 P95 | 32.55 → 30.95 | 28.15 | 与原 Vue 差异未过门槛，慢于上游 |
| 单滑块累计复制 | 6.50 → 5.25 | 9.50 | 与原 Vue 差异未过门槛，低于上游 |
| 八滑块首次玻璃绘制 | 311.65 → 263.80 | 359.45 | 新 Vue 较两版都快 |
| 八滑块移动到复制 | 37.48 → 32.88 | 27.30 | 降低 12.3%，与上游差异未过门槛 |
| 八滑块移动 P95 | 53.19 → 48.75 | 37.68 | 两组比较均未过门槛 |
| 八滑块累计复制 | 75.30 → 41.25 | 37.60 | 中位数下降 45.2%，两组比较均未过门槛 |
| 八滑块动画回调累计 | 235.15 → 217.00 | 210.00 | 两组比较均未过门槛 |
| 八滑块独立 GPU 查询合计 | 75.99 → 130.33 | 334.75 | 比原 Vue 高 71.5%，比上游低 61.1% |

**官网实测。** 带滚动数字的主示例按下到目标画布复制从 29.30 降到 24.60 ms，达到门槛。连续移动从 27.73 降到 26.18 ms，P95 从 32.07 降到 30.00 ms，均未过门槛。官网只比较 Vue 前后版本。

## 改动与取舍

- **输入。** 单滑块直接绑定原生 range、标签和表单值，沿用 UI SDK 的数值步进、方向键和边界计算。保留 v-model、滚动数字、图标插槽和原有玻璃弹簧。去掉每次移动都要同步的多滑块组件树。
- **复制。** 借鉴上游的[分区复制](https://github.com/bilalgursen/liquid-glass/blob/64e81488d06060c6e5d3a4625a25d8fcf31afc0b/src/components/liquid-glass/controls/glass/runtime.ts#L896)。保留 Vue 的同帧纹理共享和相同输出复用。主动拖动的画布直接更新。繁忙帧中，其他共享背景但高光不同的滑块先在原坐标绘制，再把变化区域排入共享画布，一批完成后复制。可见画布仍独立更新。新增的 RGBA8 缓冲最多约 2 MiB，创建失败走原路径，闲置约两秒后回收。
- **画面。** 跳过中间缓冲并直接平移视口的试验在 646 个检查点中有 [314 个哈希不匹配](rejected-direct.json)，未采用。保留方案的[逐帧采样](dense/differences.json)为 0 / 646，[常规联动](groups/differences.json)为 0 / 546。两套检查有重叠。哈希覆盖本次指定画布和时刻，不能证明所有浏览器完全相同。
- **开销。** 八滑块的 GPU 增量主要来自缓冲复制 49.84 ms 和清除 4.07 ms。单滑块不走批处理。常规计时的八滑块主线程复制差值 34.05 ms，小于 39.60 ms 的波动门槛。没有将 GPU 查询运行中的主线程数据并入常规结果。
- **功能。** [专项检查](checks.txt)包括正常绘制、分配失败、无 WebGL、键盘、RTL、标签、原生调整、禁用、取消、反向、尺寸、主题、减弱动态效果和上下文恢复。临时缓冲创建与释放各一次。

## 测试与复算

在 [d30a14b](https://github.com/TuDouPn/LiquidGlass-Vue/commit/d30a14b71450817b1c2468003a64fdbc17fe93fd) 上，[此前的工作区补丁](prior.patch)为 a，再加[本次改动](changes.patch)为 b。c 为 [React 4.0.7](https://github.com/bilalgursen/liquid-glass/commit/64e81488d06060c6e5d3a4625a25d8fcf31afc0b)。保留此前未提交工作，未发布。三者都按同一份生产夹具构建。按 ABC、CBA、BAC、CAB 交替，每个样本新开浏览器。24 个正常样本、12 个独立 GPU 样本及 8 个官网样本均通过校验，无控制台或 WebGL 错误。

每次从 40 拖到 83，24 次移动。对照组逐条核对手势、画布尺寸与去重后的数值序列。移动延迟取事件时间戳到目标画布下一次 drawImage 返回，不代表显示器出光，也不保证该次复制一定包含刚到达的数值。复制耗时包括整个动作和回弹期间的位图交接、关闭以及 GL 和 2D 来源的 drawImage。GPU 查询单独统计 drawArrays、上传、生成多级纹理、清除和 blitFramebuffer，不含合成器或功耗。查询本身有额外开销，不能将其与主线程节省的毫秒数相减。未测 Safari 或手机真机。

按 [stats.mjs](../../kit/stats.mjs) 判定，差值需超过基线的 5% 和三倍中位绝对偏差，并且四轮全部同向。未过门槛表示证据不足。

在项目根目录只复算已有对照数据时，使用空的临时目录。运行 report.mjs 会重写本目录的统计文件。

```sh
z=perf/results/slider-407-20261228
o=perf/out/slider28
mkdir -p "$o/cross"
tar -xzf "$z/samples.tar.gz" -C "$o/cross"
node "$z/report.mjs"
node perf/results/copy-press-20261227/press.mjs "$z/site" site --verify
```

重新采样时，在当前候选源码与已安装的项目依赖下，从空的 perf/out/slider28 开始。

```sh
z=perf/results/slider-407-20261228
o=perf/out/slider28
mkdir -p "$o/base"
git archive d30a14b src | tar -xf - -C "$o/base"
git apply --directory="$o/base" "$z/prior.patch"
git clone --no-checkout https://github.com/bilalgursen/liquid-glass.git "$o/react"
git -C "$o/react" checkout --detach 64e81488d06060c6e5d3a4625a25d8fcf31afc0b
node "$z/prepare.mjs"
node "$z/check.mjs"
node "$o/cross/bench.mjs" all slider sliders
node "$o/cross/timers.mjs" gpu sliders
node "$z/report.mjs"
```

类型检查和 npm run build 通过，含官网 35 个双语页面、117 项本地资源和组件库。Vite 仍有超过 500 kB 的分包提示。完整玻璃回归沿用[此前的功能回归设置](../vue-407-20261228/METHOD.md#回归环境)关闭 Chrome 后台限速。正式计时使用项目默认性能环境。
