# 三方对照方法与复现

本机 Apple M4 Pro，macOS 27.4，接通电源，Chrome 159.0.8154.113 无头模式，ANGLE Metal。模拟 393 × 780 触屏，DPR 2，主线程六倍降速，GPU 全速。每个正式样本都启动新浏览器和新配置文件，操作系统及驱动缓存不清空。都是 Vite 生产构建，使用同一个本机静态文件服务。

| 标识 | 测试源码 | 说明 |
| --- | --- | --- |
| B | [本地优化版](candidate.json) | 基于 D 修改，版本号未变。逐文件 SHA-256 固定实测源码 |
| D | [LiquidGlass-Vue 0.10.0](https://github.com/TuDouPn/LiquidGlass-Vue/tree/662ef157201ac259fbabfca811cb1032f00c3f32) | 与本地 GEO 部署版的组件代码一致，原始移植基于 [476bd84](https://github.com/bilalgursen/liquid-glass/commit/476bd84cf60d344ce76c76625bfde2ece43bfe4b) |
| A | [NegarHoldings 4.0.10](https://github.com/NegarHoldings/vue-liquid-glass/tree/35432195b81536bf9498770d2377032d13c5c646) | 版本号属于该 Vue 移植项目 |
| C | [React 4.0.7](https://github.com/bilalgursen/liquid-glass/tree/64e81488d06060c6e5d3a4625a25d8fcf31afc0b) | 与前一批固定相同的合并提交，未叠加未合并的 PR |

## 哪些量可以比较

- 对同一[测试页面](../overall-vue-090-react-404-20261226/cross/fixture/)的四份生产构建轮流操作。Vue 共用模板，仅调整导入名、无障碍标签、导航和徽章参数。React 使用相同数据、控件约束和动作。可选材质的核心对照项设为 hybrid。每个构建共享一个入口，每页只挂载当前场景。入口大小及加载包括框架、测试代码和多种控件，不代表整站或单独安装组件后的包体。
- 每个场景按 ABCD、DCBA、BADC、CDAB 顺序串行执行。各版本在每个位置各出现一次。以[项目统计规则](../../kit/stats.mjs)计算各自四轮中位数。优化版对 D、A、C 分别判定，差异须超过对照中位数的 5% 和该对照的三倍中位绝对偏差，四轮配对同向。未达门槛只表示本批数据不足以区分。没有多重检验校正，不给不同场景强行加权。
- 首次玻璃绘制从导航开始到第一次 WebGL 来源的 2D 画布复制完成。选择框计触发器。转场由普通按钮触发，加载时没有玻璃。空闲观察约 650 ms，徽章设计上持续动画。帧间隔 P95/P99 先按单轮取分位数，再跨轮取中位数。交互计时窗口含回弹和静止帧，动画脚本为帧回调累计，不能据此推算屏幕帧率。
- 滑块从 40 拖至 83，每次 24 个移动事件。延迟从事件时间戳开始，到目标滑块的下一次 drawImage 返回。校验输入、值序列去重结果、联动终值、画布尺寸和目标画布复制。此指标无法确认本次复制包含最新输入，也不包含实际屏幕显示延迟。两段耗时的中位数不一定相加等于总中位数。
- 选择框首次抬手到绘制取探针记录的下一次默认帧缓冲绘制或 WebGL 画布复制，不保证面板已完整可见。最长帧内的链接和重叠长任务只显示时间相关性。卡片连续滚动两次，每次约 720 ms、600 CSS 像素。首次滚动中段取交互计时窗口开始后 300–860 ms，避开前 200 ms 等待和停止后的恢复期。
- 画布复制累计包含主线程 WebGL 和 2D 来源的 drawImage、位图移交和关闭。缓冲复制单指 WebGL blitFramebuffer。另跑八滑块拖首项，使用 [GPU 探针](../../kit/gpu.mjs)分别计时绘制、纹理上传、多级纹理生成、缓冲复制和清除。每轮先加总再取中位数。检查查询支持、计数匹配、无未读和 disjoint。额外计时会干扰调度，不混入普通样本，也没有测浏览器合成、整机功耗。
- 离屏与兼容性均为单次功能诊断。将页面移出视口，约 0.5 s 和 3.3 s 采样，返回后再等 1.5 s。记录 WebGL 二维及数组纹理第零层的分配和删除，以及 DOM 画布面积，均不能等同实际显存。单独屏蔽 KHR_parallel_shader_compile 来检测降级分支，保留硬件 WebGL2，不能模拟具体手机的编译速度或真机体验。

## 补充说明

- 先用上轮[准备脚本](../vue-trio-20261229/prepare.mjs)构建原版和两家对照，再替换测试目录里的组件源码，单独重建 B。最终数据来自同一批四轮测试，旧报告和开发试跑样本都没有混入。正式组启用硬件加速，未屏蔽任何扩展，也未强制降级。
- 选择框有充足准备时间。额外统计首次玻璃绘制后到交互计时窗口开始前的长任务累计，空闲批次的短任务不计入该项。快速打开、准备到一半、超出准备上限及没有空闲回调时的行为另做功能检查。
- 每个场景保留四轮样本并分别比较。报告中数字方向取自基线对新版本的判定，P95 为第 95 百分位。上传面积、绘制次数、链接次数只代表工作量。GPU 专项和诊断不参与常规延迟排名。
- 离屏、禁用并行编译、长时间静置的诊断对比三家实现，不含 D。专项另查打开轻量模式的卡片滚动及手动切换滚动策略。禁用并行编译只为命中兼容分支，不能复现 Android 真机性能。

## 从项目根目录复现

使用 Node 22.12+、npm 和 Chrome，先按仓库手册安装根目录依赖。复用之前已固定到指定版本的两份源码时，跳过 git clone 与 checkout。在没有 cross 子目录的临时输出目录运行，确保端口 5231–5234、5256–5258、5263 空闲。重跑会刷新本报告目录的数据文件。

```sh
p=perf/out/trio-1229
o=perf/results/vue-trio-optimized-20261229
mkdir -p "$p"
git clone https://github.com/NegarHoldings/vue-liquid-glass.git "$p/NegarHoldings"
git -C "$p/NegarHoldings" checkout --detach 35432195b81536bf9498770d2377032d13c5c646
git clone https://github.com/bilalgursen/liquid-glass.git "$p/bilalgursen"
git -C "$p/bilalgursen" checkout --detach 64e81488d06060c6e5d3a4625a25d8fcf31afc0b
node "$o/build.mjs"
bash "$o/run.sh"
node "$o/report.mjs"
node "$o/chart.mjs"
node "$o/diagnostics.mjs"
node "$o/idle.mjs"
node "$o/check-light.mjs"
node "$o/check-select.mjs"
```

只复算性能表时，解压 samples.tar.gz 到 perf/out/trio-1229/cross/ 下并运行 report.mjs。不要把不同构建的样本混入同一个目录。run.sh 支持跳过已有文件以恢复中断的批次。
