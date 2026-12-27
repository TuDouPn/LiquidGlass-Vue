# Carousel 双端 WebGL 折射与生产包对照

2026-12-27，main 工作树，0.9.0。A 为 a58f2a88d65053f55ad84aa96d101c45d6d03950 加第四项 Accordion 和 Toast 完成时的未提交改动。[本项补丁](carousel.patch)包含组件、官网示例、类型、说明和更新日志。未改 SDK、公共引擎或默认播放行为。

## 行为与取舍

- [上游合入的轮播](https://github.com/bilalgursen/liquid-glass/blob/2107a389cc0afecacc98e94c3ebb935123eea4d9/src/components/liquid-glass/glass-carousel.tsx)在原始移植基线 476bd84 之后新增。Vue 保留原有插槽、指示器、触屏和键盘交互。[渲染器](../../../src/components/upstream/carousel-edges.ts)保留来源及 MIT 许可说明。
- [GlassCarousel](../../../src/components/GlassCarousel.vue) 默认仅淡出。原有 bend=true 自动启用 WebGL2，传对象可调 push、reach、depth、swell、swellReach、bow、split。fade 支持 edge 和 blur。横向与纵向共用逻辑。官网[纵向示例](../../../src/site/examples/carousel-variants.vue)可切换折射、调节强度和色散。
- 可见的折射轮播共用一个额外的 WebGL2 上下文，使用引擎调度，每个轮播各保留一张卡片纹理。滚动时更新位置、比例与透明度，两端合并绘制再复制到两个窄画布。主示例每端 45 CSS px，DPR 2 下共用 180 × 310 绘图缓冲。首次采集与图片、字体、主题、尺寸及内容更新仍有成本。离屏约 2 秒回收，关闭或卸载立即释放，最后一个使用者退出时释放共用资源。
- 纹理图集以 DPR 2、每边 4096、基础层 4194304 像素和 16 张卡片为上限。空间不足、WebGL2 不可用、链接未完成、上下文丢失、视频、嵌套画布、iframe 或无法安全读取的图片等使用固定 SVG 折射。回退不应用自定义光学参数。静态快照不能保证重现任意 CSS 动画、悬停或复杂滤镜。主要收益是视觉可调性。对启动时间敏感或大量动态内容的页面建议沿用默认淡出。
- [模块体积与源码差异](sizes.json)显示，生产包中 GlassCarousel 的 JS、CSS 分别增加 576、325 字节 gzip，另有 4531 字节 gzip 的异步边缘模块。一个页面如有其他开启 bend 的轮播也可能加载该模块，即使当前查看的轮播关闭折射。单独的库用例验证默认不创建边缘程序。

## 最终 A/B

Windows Chrome，本机 gzip 生产包，模拟触屏 393 × 780、DPR 2、CPU 六倍降速、GPU 全速。两组分别 AB、BA、AB、BA，独立新浏览器。每组 A、B 源码只差三个组件库文件。双方均使用第四项的官网文档和示例，排除新调节控件开销。第一组使用主示例原有 bend，比较 SVG 与 WebGL2。第二组仅去掉双方主示例的 bend，页面下方纵向示例保持原样。两组在同一位置从 75% 向 20% 横拖，14 步，步间隔 16 ms，等待 2500 ms。共 16 个有效样本，最终均选中第三张，前台、输入、上下文、控制台和 WebGL 错误检查通过。

按 [stats.mjs](../../kit/stats.mjs) 比较中位数。差值须超过 A 的 3 倍 MAD 与 A 中位数 5% 的较大值，且至少 80% 配对同向，四轮即四对同向。下表时间单位均为 ms。所有达到门槛的指标及主要未过门槛的指标见[逐项判定](metrics.md)。[折射汇总](result/bend/ab.json)和[淡出汇总](result/plain/ab.json)保留全量结果，逐轮见[折射 A](result/bend/a)、[折射 B](result/bend/b)、[淡出 A](result/plain/a)、[淡出 B](result/plain/b)。

|指标|折射 A → B|判定|淡出 A → B|判定|
|---|---:|---|---:|---|
|活跃 WebGL 上下文|1 → 2|增加|1 → 1|不变|
|首次内容绘制|1004 → 1022|未过门槛|926 → 988|未过门槛|
|加载阻塞，原始|1944 → 2273.5|未过门槛|1961.5 → 2790.5|回退|
|加载阻塞，按时间重叠补算|2729 → 3140|回退|2755.5 → 2803|未过门槛|
|按下到首次 GL 绘制或复制|97.75 → 69.95|缩短|89.45 → 101.10|未过门槛|
|按下到探针帧时间戳|197.55 → 48.10|缩短|184.20 → 185.75|未过门槛|
|帧间隔 P95|128.10 → 134.38|未过门槛|123.40 → 121.29|未过门槛|
|帧间隔 P99|157.70 → 164.55|未过门槛|158.69 → 158.88|未过门槛|
|最大帧间隔|187.55 → 200.10|未过门槛|193.70 → 190.65|未过门槛|
|脚本累计|4079.5 → 4129.15|未过门槛|4032.2 → 4067.6|未过门槛|
|着色及复制面积，各自 MP|14.62 → 16.97|增加|15.125 → 16.14|增加|

- 折射组运动期间样式读取 7114 → 6461.5，减少 9.2%。空闲窗口每秒脚本耗时 359.75 → 306.50。复制次数 330.5 → 415.5，累计复制 201.95 → 251.80。同步调用累计 60.05 → 113.35，含 2D getImageData 读回。加载期同步调用 34.35 → 73.30，纹理上传 8 → 11。默认组 mipmap 生成 345 → 364.5，累计着色和复制面积各增加 6.7%。均为整个页面的测量，不能归因于单一纹理或折算成 GPU 执行时间。
- [加载脚本](../../kit/measure.mjs)排除开始时间早于 FCP 的整段长任务。淡出组 A 三轮、B 一轮有长任务跨过 FCP。附加口径仅统计各任务起点加 50 ms 到任务结束与 FCP 到加载窗口结束的重叠时间。[折射逐轮补算](result/bend/overlap.json)四轮均增加，[淡出逐轮补算](result/plain/overlap.json)两增两减。两种口径均保留。
- [探针](../../kit/probe.js)看任意上下文首次绘制或 GL 复制。新增的边缘绘制也可触发记录。toFrame 取之后一次探针回调传入的帧时间戳，该时间戳可能早于同帧已执行的绘制。折射 B 四轮 toFrame 都小于 toDraw，因此不能把差值解读为实际显示延迟或帧率提升。

## 迭代与视觉验收

[初版折射](bend/ab.json)的帧间隔 P95 从 153.23 增至 189.86，达到回退门槛。[初版淡出](plain/ab.json)还出现未分配资源的离屏轮播启动回收计时器。修订后只对已有资源计时，同帧箭头共用布局读数，条件满足时把淡出合入着色器。[中间版](final/ab.json) P95 为 149.73 → 162.51，未过门槛，[中间版录帧](frames/strict.json)检查发现快速切换时边缘内容落后一帧。最终版在 SDK 写入位置的同帧更新边缘，重新跑两组。前 24 个样本和最终 16 个样本分开统计。

[原版静止](a-0.png) · [新版静止](accepted-0.png) · [原版切页](a-10.png) · [新版切页](accepted-10.png) · [纵向示例](vertical.png)

在固定时钟下点第三个指示器，3 帧静止加 154 帧动画。[严格对照](result/pixels.json)的 157 帧截图和画布列表全部不同。新版新增边缘画布，箭头玻璃采样也随背景变化。[基线哈希](frames/a-carousel@2x.json)与[最终版哈希](frames/last-carousel@2x.json)显示，除两侧箭头外，播放与指示器画布也分别有 3、6 帧哈希不同。

[分区统计](result/regions.json)按物理像素 x 从 70 到 715、y 从 624 到 933 的轮播视口和每侧 90 像素宽的边缘计算。两端共 4700307 个变化像素。中央静止和末帧完全一致，动画期间 9 帧合计 151 个像素不同，最大单通道差 1/255。视口外紧邻的单列边界共 314 个变化像素，控件区 9 帧共 15 个像素不同，控件最大差 1/255。未达整页逐像素一致。未测真机、Safari、显存占用或功耗。

## 复核

生产包和本地开发站均通过英文浅色桌面键盘、中文深色触屏操作。覆盖横纵切页、循环、播放暂停、折射开关、强度调整、源码与文档。键盘用空格切换开关，首次测试用 Enter 等待开关变化超时，按实际键位修正测试后通过。公开类型检查与 check-glass.mjs 玻璃回归通过。

完整构建含类型检查、35 个双语路由、117 个本地资源和库构建。独立[包用例](check.mjs)和[记录](lifecycle.json)覆盖 SSR、减少动态效果、无 WebGL2、键盘与拖动、调参、异步图片、动态视频、上下文丢失和恢复、双实例共用、尺寸与方向切换、17 张卡片、离屏和卸载。桌面与触屏从第二页到第三页的过程中，边缘纹理累计上传均保持 1 次。另有[官网交互用例](site.mjs)及[类型用例](consumer.ts)。

```sh
npm run build
node node_modules/typescript/bin/tsc --strict --noEmit --moduleResolution Bundler --module ESNext --target ES2022 --skipLibCheck perf/results/carousel-edges-20261227/consumer.ts
node perf/results/carousel-edges-20261227/check.mjs
node perf/results/carousel-edges-20261227/site.mjs http://127.0.0.1:5173
node perf/kit/check-glass.mjs
node perf/results/carousel-edges-20261227/verify.mjs
```

复测时使用独立工作副本。将本项补丁反向应用到本项完成后的工作树生成 A，复制 A 为 B，仅将 sizes.json 列出的三个文件更新至最终版。分别构建。淡出组再从双方 src/site/examples/carousel.vue 的主轮播移除 bend 后构建。以下使用未占用的输出路径。由于视觉升级，像素比较会报告差异。

```sh
node perf/results/stages-10-15-20261227/tools/pair.mjs ab perf/out/recheck/a/dist perf/out/recheck/b/dist perf/out/recheck/result carousel --outcomes
node perf/results/stages-10-15-20261227/tools/pair.mjs frames perf/out/recheck/a/dist perf/out/recheck/b/dist perf/out/recheck/frames perf/out/recheck/png --pages carousel
```

[分区脚本](regions.mjs)读取原始截图，参数为包含 a 和 accepted 两个录制子目录的路径。重录时将第二个录制目录命名为 accepted，并在独立副本上运行，以保留本次统计及代表帧。
