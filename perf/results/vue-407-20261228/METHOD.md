# 测试范围与复现

[Vue PR #17 基底](https://github.com/TuDouPn/LiquidGlass-Vue/commit/d30a14b71450817b1c2468003a64fdbc17fe93fd) 加本次工作区改动，对比 [React 4.0.7](https://github.com/bilalgursen/liquid-glass/commit/64e81488d06060c6e5d3a4625a25d8fcf31afc0b)。未采用仍在审阅的 #184。两版的首次绘制数据包含整个夹具入口的加载、解析和执行。夹具内多个场景共享入口，每次只挂载一个场景。首个 WebGL 到 2D Canvas 的拷贝完成作为首次玻璃绘制。选择框为触发器，两个转场在操作前没有玻璃。

## 测量边界

- M4 Pro、macOS 27.4、Chrome 159 无头模式、ANGLE Metal。模拟 393 × 780 触屏，DPR 2，主线程降速 6 倍，GPU 全速。每个样本新启 Chrome，未清理系统和驱动缓存。按上游→Vue、Vue→上游、上游→Vue、Vue→上游依次运行。每个场景独立比较。未测手机真机、Safari、功耗、全站路由或所有组件。
- 沿用[历史跨框架夹具](https://github.com/TuDouPn/LiquidGlass-Vue/blob/8b9e135b8fd4fa91758f207d5c1af870e7e60791/perf/results/overall-vue-090-react-404-20261226/cross/README.md)，新增 8 滑块、8 复选框和 Badge。[准备脚本](prepare.mjs)从同一模板产出两版，固定字体、静态背景、控件尺寸和手势。双方支持材质的比较项显式使用 hybrid。使用相同 Vite 构建与本地服务。结果中的 c 为 React，b 为 Vue。
- 按 [stats.mjs](../../kit/stats.mjs) 比较四轮中位数。变化须同时超过 React 基线中位数的 5% 和 3 倍中位绝对偏差，四轮同向才判定。未过门槛表示证据不足。多项指标未做多重检验校正，不将不同场景的百分比合并成总分。
- 主线程画布复制含 WebGL 来源、2D 来源、位图取出与关闭。动画脚本为动画帧回调内累计耗时，含回弹。计时窗口含静止时段。滑块延迟从输入时间戳计到目标画布下一次 drawImage 返回，无法保证该次复制已包含最新数值，也未测屏幕出光。每个样本复查 24 个移动事件、实际复制次数、去重后数值和画布尺寸。两个分段中位数之和可能与总延迟中位数不同。
- 独立 GPU 计时带额外开销。EXT_disjoint_timer_query_webgl2 分开记录绘制、纹理上传、生成多级纹理、清除和缓冲区复制。检查所有查询已回收、没有 disjoint、计数与探针一致。GPU 计时不含浏览器合成、位图移交或整机资源消耗。
- 资源生命周期另用单次诊断。WebGL 仅跟踪 TEXTURE_2D 与 TEXTURE_2D_ARRAY 的第零层纹素，按分配和删除调用记录。展示画布只统计 DOM 内像素。未统计临时缓冲、其他层、驱动分配和延迟回收。两个数字不能相加推算实际显存。短暂离屏约 0.5 秒，持续离屏约 3.3 秒，另有官网返回与交互检查。

## 重现跨框架数据

从仓库根目录使用 Node 22.12+、npm、Chrome 和已安装的根目录依赖。在干净副本中运行，结果脚本会覆盖本目录的同名输出。两版各四轮，按顺序执行。

```sh
z=perf/results/vue-407-20261228
o=perf/out/dec28
mkdir -p "$o/current"
cp -R src "$o/current/"
git clone --no-checkout https://github.com/bilalgursen/liquid-glass.git "$o/react"
git -C "$o/react" checkout --detach 64e81488d06060c6e5d3a4625a25d8fcf31afc0b
node "$z/prepare.mjs"
npm ci --prefix "$o/cross" --ignore-scripts --no-audit --no-fund
node "$o/cross/build.mjs"
node "$o/cross/bench.mjs" all
node "$o/cross/report.mjs"
node "$z/drag.mjs"
node "$z/tables.mjs"
node "$z/gpu.mjs"
node "$z/memory.mjs"
node "$z/memory.mjs" --extended
node "$z/idle.mjs"
```

也可在 prepare.mjs 后将 [136 条原始记录](cross/samples.tar.gz)解压进 `perf/out/dec28/cross`，仅运行 report、drag、tables 复算。原始统计包含完整环境、事件、结果和逐帧计数。

## Vue 改动前后

对照 d30a14b 与本次 Vue 改动，a 为基底，b 为候选。沿用[按压测试方法](https://github.com/TuDouPn/LiquidGlass-Vue/blob/8b9e135b8fd4fa91758f207d5c1af870e7e60791/perf/results/copy-press-20261227/METHOD.md)的 pair.mjs、bench.mjs、press.mjs 和 groups.mjs，使用相同的 controls 生产夹具。比较 checkbox、solo、many，因首次观测到复选框冷启动变慢，另用相同构建复核 checkbox 四轮。两批分开记录。官网 Badge 与返屏诊断在 P1 完成时运行。

- [控件逐轮数据](controls/) · [复选框复核](recheck/) · [联动画布检查](groups/groups.json.gz) · [像素差异清单](groups/differences.json)
- [徽章缩略图](badge.json) · [官网离屏资源](offscreen.json) · [快速返回与长时间离屏](check-reentry.json)

## 回归环境

`npm run check` 和 `npm run build` 通过，包括 35 个双语页面和 118 项本地资源。Vite 报告官网存在超过 500 kB 的分包。控件、[深浅色跨域与可见性](visibility.json)、绘制故障隔离均通过。两次短暂停留窗口的资源诊断曾与其他 Chrome 功能检查重叠，延长版选择框另行记录。正式跨框架、GPU 和 Vue 改动前后计时均串行进行。

`node perf/kit/check-glass.mjs` 默认环境的多次运行先后在日期滚轮、鼠标滑动反向、抽屉重新打开和列表滚动解锁处失败。这些断言分别在其他轮次通过，抽屉独立复查也通过。最后一次仅针对功能回归，通过 `CHROME` 设置浏览器启动包装，附加 `--disable-renderer-backgrounding --disable-background-timer-throttling --disable-backgrounding-occluded-windows --disable-extensions`，用 `caffeinate -i` 阻止空闲休眠，脚本、断言和 CPU 减速参数保持不变。失败原因未能单独定位。

关闭后台限速后的完整玻璃回归通过。[控件和玻璃回归输出](checks.txt)保留了最后一次验证的结果。上述调整未用于正式性能对照。
