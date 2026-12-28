# 测量与复现

## 对照版本

- a 为本次开始时的 Vue 工作区，含[上一轮优化](../slider-407-20261228/README.md)。起点为 [d30a14b](https://github.com/TuDouPn/LiquidGlass-Vue/commit/d30a14b71450817b1c2468003a64fdbc17fe93fd) 依次应用上轮的 prior.patch、changes.patch。
- b 为 a 加[这次的修改](changes.patch)，版本均为 0.9.0。
- c 固定为 [React 4.0.7](https://github.com/bilalgursen/liquid-glass/commit/64e81488d06060c6e5d3a4625a25d8fcf31afc0b)。只比较同一组测量中的改动，不用不同批次的绝对毫秒数相减。

## 口径

M4 Pro 的 Chrome 无头模式，ANGLE Metal，模拟 393 × 780 触屏、DPR 2、主线程六倍降速、GPU 全速。Vite 生产构建。每个样本新开浏览器，顺序 ABC、CBA、BAC、CAB。每次从 40 拖到 83，发送 24 个移动事件。联动组的 8 项都必须到 83。核对视口、画布尺寸、操作值序列、可见性、控制台和 WebGL 状态。官网带滚动数字的滑块只比较两次 Vue 构建，顺序 AB、BA、AB、BA。

- 以 pointermove 的时间戳到该滑块下一次 drawImage 返回计为移动延迟。先取每个样本中位数和 P95，再取四轮中位数。afterDelivery 从窗口接到常规 pointermove 开始，支持 pointerrawupdate 时一部分数值处理会提前，不能只看这一段。它不是整次事件的 CPU 成本。复制完成也不能证明像素已出现在屏幕上。
- copy 含整段交互和回弹期 2D 与 WebGL 来源的画布复制及位图移交与关闭。blits 是 WebGL 缓冲区间的复制次数。两项含义不同。独立 GPU 测量合计绘制、纹理上传、生成多级纹理、缓冲区复制和清除。查询会干扰调度，常规计时未开启逐调用 GPU 查询。没有测合成器、功耗、真实手机或 Safari。
- [判定规则](../../kit/stats.mjs)要求四对同向，差值幅度同时超过基线中位数的 5% 和三倍中位绝对偏差。表内 ↑ 和 ↓ 表示达到门槛，· 表示证据不足。次数只用于说明工作量。

## 复算

在项目根目录执行，使用空的临时目录。report.mjs 重新生成统计文件。每轮的 a、b、c 分别是原 Vue、新 Vue、上游。

```sh
z=perf/results/slider-gpu-20261228
o=perf/out/slider28
mkdir -p "$o/cross"
tar -xzf "$z/samples.tar.gz" -C "$o/cross"
node "$z/report.mjs"
node perf/results/copy-press-20261227/press.mjs "$z/site" site --verify
```

## 重新采样

使用已安装根依赖的候选源码，在新的空临时目录中执行。prepare.mjs 复用上轮生产夹具，将第一项和第八项设为两组独立手势，分别读取对应画布。官网另按[既有按压脚本](https://github.com/TuDouPn/LiquidGlass-Vue/blob/8b9e135b8fd4fa91758f207d5c1af870e7e60791/perf/results/copy-press-20261227/METHOD.md)构建和测试 site。逐帧测试使用 [groups.mjs](../copy-press-20261227/groups.mjs) 的 --touch 模式，密集采样仅测 slider，每次移动后连续取 10 帧，另在 DPR 1.25 下复查。

```sh
t=perf/results/slider-407-20261228
z=perf/results/slider-gpu-20261228
o=perf/out/slider28
mkdir -p "$o/base"
git archive d30a14b src | tar -xf - -C "$o/base"
git apply --directory="$o/base" "$t/prior.patch"
git apply --directory="$o/base" "$t/changes.patch"
git clone --no-checkout https://github.com/bilalgursen/liquid-glass.git "$o/react"
git -C "$o/react" checkout --detach 64e81488d06060c6e5d3a4625a25d8fcf31afc0b
node "$z/prepare.mjs"
node "$o/cross/bench.mjs" all slider sliders
node "$o/cross/last.mjs" last sliders
node "$o/cross/timers.mjs" gpu sliders
node "$z/report.mjs"
node "$z/check.mjs"
```
