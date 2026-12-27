# 13 个独立场景的三方对照

[逐轮数据](rounds.csv) · [配对结果](comparison.json) · [动作和画布校验](validation.json) · [测试脚本](fixture/)

本组沿用[最初对照](../../upstream-404-vue-090/METHOD.md)的操作，增加 40 项 Select。原先的 10 个 Switch 在本组只测独立浏览器。每个场景都以新配置的 Chrome 单独启动，避免上一页的 WebGL 工作影响下一页。历史样本没有并入本组。

| 标记 | 来源 | 端口 |
| --- | --- | --- |
| A | Vue 0.9.0，`a58f2a88d65053f55ad84aa96d101c45d6d03950`，其组件源码与 `v0.9.0` 一致 | 5231 |
| B | 第八阶段结束后的 Vue 工作树快照，包含新文件 `src/components/upstream/offscreen.ts` | 5232 |
| C | 上游 React 4.0.4，`b467fca70a57142a82e77e1bdaae4f7352e30537` | 5233 |

三组使用相同的 [CSS 入口](fixture/page.css)、静态背景、字体、尺寸和操作目标。A、B 通过 Vite 别名分别引用整套组件源码，入口是 `b.js` 和 `App.vue`。C 入口沿用旧名 `a.tsx`。三组共用的 CSS 前缀相同，Vue 额外带组件样式，两版 Vue 的 CSS 在消除作用域标识差别后相同。单个入口内含所有场景，按路径仅挂载目标控件。加载时间含夹具整体的解析和执行成本，官网加载与单组件分发体积另计。

## 计时与判断

测试使用 Windows、Chrome 159.0.8154.113 无头模式、ANGLE D3D11、RTX 5060 Ti。触屏视口为 393 × 780，DPR 2，CPU 降速 6 倍，GPU 全速。每个场景串行运行 ABC、CBA、ABC、CBA。B 始终处在中间位置，无法排除运行顺序与驱动缓存造成的影响。本次模拟不代表真机和 Safari。

- [bench.mjs](fixture/bench.mjs) 核对视口、GPU、画布非透明像素、回调或滚动终点、WebGL 上下文、控制台和 WebGL 错误。转场检查是否启动、只更新一次和退出后无可见覆盖层。像素读取位于计时窗口之后。
- [sample.mjs](fixture/sample.mjs) 在控件首次 GL 到 2D 复制后等待 700 ms，采集 650 ms 静置窗口。操作窗口开始 200 ms 后执行动作，结束后通常等待 1200 ms，Gather 等待 2200 ms，Sweep 至少 6300 ms。卡片由固定轨迹分两次滚动 600 px。转场在点击前仅显示普通按钮。
- Select 无搜索，分别列出 8、40、80 项。点开后等待至少 1200 ms，定位并选择第二项。校验数量、回调和 City 2 文案。触发器首绘、面板像素和文字可见是不同事件。常规计时没有要求选中前面板已画出非透明像素。长停顿会推迟第二次点击，可结合 `motion.pointerGap`、`motion.gapMax`、`motion.windowMs` 和 `motion.programWait` 解读。
- Slider 从 40 拖至 83。输入指标以首次按下开始，后续连续拖动延迟需单独测量。`motion.gapP95`、`motion.gapP99` 包含动作窗口内的静止时段。上传、复制和着色面积分别统计，不能相加或直接换算成 GPU 时间。
- [report.mjs](fixture/report.mjs) 调用 [stats.mjs](../../../kit/stats.mjs)。`ab` 对比 A → B，`cb` 对比 C → B，`ca` 对比 C → A。每项中的 `a`、`b` 分别指该对的前后两端。对四轮有效配对取中位数，差值绝对值须超过基线 5% 和 3 倍 MAD，四对均同向才算过阈值。只解释样本数完整的指标。帧数、绘制次数等用于说明工作量，单靠次数无法推断是否更流畅。

## 复现

从仓库根目录运行。先准备好根目录依赖，在空的 `perf/out/p9` 中放置 `base/src`、`current/src` 两份源码快照。确认三个端口空闲，计时期间不要并行运行其他构建、浏览器测试、跟踪或录屏。下列步骤使用 PowerShell。

```powershell
Copy-Item -Recurse perf/results/overall-vue-090-react-404-20261226/cross/fixture perf/out/p9/cross
git init -q perf/out/p9/cross/react
git -C perf/out/p9/cross/react sparse-checkout set src/components perf/bench
git -C perf/out/p9/cross/react fetch --depth=1 --filter=blob:none https://github.com/bilalgursen/liquid-glass.git b467fca70a57142a82e77e1bdaae4f7352e30537
git -C perf/out/p9/cross/react checkout --detach FETCH_HEAD
npm ci --prefix perf/out/p9/cross --ignore-scripts --no-audit --no-fund
node perf/out/p9/cross/build.mjs
node perf/out/p9/cross/bench.mjs all
node perf/out/p9/cross/report.mjs
```

计时脚本拒绝覆盖已有样本。汇总脚本要求 13 × 3 × 4 个样本均有效，再重新写出本目录的三个结果文件。复测前应使用独立工作副本保留原数据。
