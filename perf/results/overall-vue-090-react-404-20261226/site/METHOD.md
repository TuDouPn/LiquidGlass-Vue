# 官网测试方法

只对照两个 Vue 官网的生产构建。上游 React 的组件基准另行测试，两套官网的路由、内容和示例设计不同，无法用这组数据比较两个框架。

- A 使用 Vue 0.9.0 原版源码。`v0.9.0` 对应 `a9bb4cf`，至 `a58f2a8` 仅更改 README 和文档截图。
- B 使用本地八阶段工作区，包含组件代码、官网拆包、示例源码按需加载和新增的组件更新记录。日志页内容量也有变化。数据反映完整站点的差异，无法单独归因给某项优化。
- 两端在同一台电脑上通过 [serve.mjs](../../../lib/serve.mjs) 提供本机 HTTP 服务，预先 gzip 压缩 JS 和 CSS。使用英语、亮色、393 × 780 模拟触屏、DPR 2、CPU 降速 6 倍、GPU 全速。每个样本启动全新的无头浏览器，屏蔽统计、GitHub API 和天气请求。未模拟额外带宽限制或网络延迟。

本轮 Windows x64、Chrome 159.0.8154.113、ANGLE D3D11、NVIDIA GeForce RTX 5060 Ti。以下 SHA-256 仅指各生产包的 `dist/index.html`。

| 构建 | 入口 JS | SHA-256 |
| --- | --- | --- |
| A | `index-SVuIj-iU.js` | `14800A1CCF9DBE016A3B9A53B919E9DCC1D99ECDCBD4D25243C47EC26B284B58` |
| B | `index-Cma-rhHM.js` | `0832DE78236C1B820D4973400AD75F699AA2A6C6041D158F3110B0B240456FFF` |

## 复现

在项目根目录操作。先按阶段总报告准备独立的官网构建，再各开一个终端启动服务。路径可替换为实际构建目录。

```sh
node perf/lib/serve.mjs perf/out/p9/base/dist 5221 --gzip
node perf/lib/serve.mjs perf/out/p9/current/dist 5222 --gzip
```

使用 [site-routes.mjs](../../../kit/site-routes.mjs) 在同一时段串行完成各页的 AB、BA、AB、BA 四对测量。测量时避免运行其他浏览器测试、构建、性能跟踪和录屏。复测时请采用独立的输出目录。

```sh
node perf/kit/site-routes.mjs --a http://127.0.0.1:5221 --b http://127.0.0.1:5222 --pages home,components,button,select,changelog --rounds 4 --out perf/out/p9/site-repeat
node perf/results/overall-vue-090-react-404-20261226/site/summarize.mjs perf/out/p9/site-repeat
```

[汇总脚本](summarize.mjs) 传入目录时只校验该处的原始数据。省略目录时校验本目录下五份原始 JSON 并重新生成 `README.md` 和 `summary.json`。每页 8 个样本。复算使用 [stats.mjs](../../../kit/stats.mjs) 的中位数和判定。变化绝对值须大于基线中位数的 5% 和 3 倍基线 MAD，且至少 80% 配对同向，四轮须全部同向。

## 指标与校验

1. 从导航开始到 DOM 首次包含首页入口滑块、目录分类单选框、Button 预览按钮、Select 组合框或更新日志条目时记录目标时间。FCP 记录首次内容绘制。长任务阻塞为目标出现后两秒前启动的全部长任务各自超过 50 ms 的部分之和。该窗口随页面就绪时间变化。
2. 等待目标和字体加载完成，首页再等 5200 ms，其他页面再等 2500 ms，然后统计同源 JS 请求。使用 Resource Timing 中正数的 `encodedBodySize` 和 `decodedBodySize`。不含 HTTP 头、HTML、CSS、字体或图片。首次操作后新增的文件按 JS 文件名和交互前清单比较。各轮先计算完整路径总量，再取中位数。
3. 首页拖动入口后确认目录路由、标题及 [View Transition 事件顺序](../../../kit/catalog-entry.mjs)，触屏滑动后滚动距离至少 300 px。转场就绪从 `startViewTransition` 到 `ready`，更新回调从回调开始到 `updateCallbackDone`，首次滚动从启动滑动到首次向下滚动事件。这三段存在包含关系，不能相加。直接进入目录或更新日志时，验证实际向下滚动超过 200 px。
4. Button 和 Select 从首次点击代码标签计时，至主示例出现带包名的代码文本为止。另等高亮节点出现并核对组件名。交互新增 JS 包含语法高亮模块，不能全部归入示例源码。未测量源码复制或面板完整绘制的时长。
5. 采集脚本在写出前断言前台可见、视口正确、交互成功、数值有限，并检查已创建的 WebGL 上下文错误、运行时异常、控制台警告和错误、同源 HTTP 错误。汇总时复核每轮顺序、视口、交互记录、错误数组、JS 明细与总量、转场时间及原始统计结果。
