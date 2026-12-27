# Tabs、TabBar 和背景纹理缓存

2026-12-26 · Vue 0.9.0 工作树 · Windows、Chrome 159.0.8154.113 无头模式、ANGLE D3D11、RTX 5060 Ti。使用 393 × 780 触屏模拟、DPR 2、CPU 降速 6 倍、GPU 全速。数据只代表这台电脑上的独立生产测试页，未测真机或 Safari。

## 比较范围

A 取自第三阶段完成后的本地源文件快照，B 在同一工作树上只改了 [engine.ts](../../../src/components/upstream/engine.ts)、[GlassTravelLens.vue](../../../src/components/upstream/GlassTravelLens.vue)、[paint-options.ts](../../../src/components/upstream/paint-options.ts) 和 [tab-bar.ts](../../../src/components/upstream/tab-bar.ts)。两侧使用同一套 Vue、样式、图标和布局。

- Tabs 逐次比较实际绘制输入，包括文字、字体、位置、透明度、颜色、描边和已加载的图标。底图和标签各自判断是否需要上传。底层玻璃重绘、页面重采样和高亮交叉淡入淡出都会使底图失效。
- TabBar 的前景沿用原来的标签画布。拖动与回弹改变底图变换，因此继续更新底图。图标和文字合在一张纹理里，无法从上传次数中拆出各自的开销。
- TabBar 和 frosted Tabs 的移动透镜只采样第 0 级，省去该底图的 mipmap。反射保持原采样方式。缓存属于单个视图，仍绘制共享的临时画布，禁止把它当作上一帧的内容。
- 这里缓存的是上传到 GPU 的纹理。没有跳过所有 DOM 读取或 Canvas 2D 绘制，也没有跨组件复用背景或磨砂结果。剩余的动态变换、混合和实时画布仍需更新，没有足够证据支持按 DOM 节点身份缓存通用快照。

## 测量方法

[场景](../../fixtures/tabs/scenarios.mjs) · [脚本](../../kit/tabs.mjs) · [判定规则](../../kit/stats.mjs) · [复现说明](../../README.md#tabs-and-tabbar)

每个样本启动独立浏览器，先长按已选 Week 等待透镜绘制，松手后确认没有触发选择。计时段依次点击 Month、Day，再拖到 Year。每个场景交替跑 AB、BA、AB、BA，以下为四轮中位数。变化超过基线的 3 倍 MAD 和 5% 且至少 80% 配对同方向才算通过阈值。四轮下要求四对方向相同。两列分别取中位数，分项相加可能与总量略有出入。上传面积以百万像素计。累计调用时间包含浏览器和驱动等待，无法直接换算成 GPU 耗时或帧率。

## 结果

40 个样本全部通过交互、视口、可见性、上下文、控制台和 GL 错误检查。每轮的分层次数和像素总和与独立探针相符。下表为 A → B，耗时单位为毫秒。↓ 表示显著下降，↑ 表示显著增加，无箭头表示未过门槛。点击场景名可查看逐轮数据和所有指标。

- 五组场景上传面积下降 45.3%–99.2%，每次画布复制对应的上传面积也全部下降。默认 Tabs 的底图和前景只需各上传 3 次。两种 TabBar 的底图上传次数未显著变化，前景均降到 9 次。
- 默认、hybrid、frosted Tabs 的脚本总耗时分别下降 10.9%、6.3%、6.8%。两种 TabBar 未过门槛。首次按下到绘制、到下一帧、帧间隔 P95、最大间隔、最慢帧脚本均没有稳定变化。预热后的触摸响应无法用于判断冷启动或实际屏幕显示时间。
- 默认和 frosted Tabs 的画布复制累计耗时分别增加 26.2% 和 6.6%。默认和 hybrid Tabs 的复制次数分别从 379.5 增至 412、352.5 增至 372.5，伴随绘制、文字填充、取矩形与样式次数增加。默认 Tabs 离屏着色面积增加，hybrid Tabs 着色和复制面积及 2D 绘制次数增加。每次复制的脚本耗时两组均下降。未据此推断帧率。
- 预热后 500 毫秒观察窗可能包括回弹或延迟重绘。hybrid Tabs 在这段时间仍有绘制，frosted Tabs 有一个 A 样本仍在绘制，TabBar 偶有一两次上传。空闲绘制和上传没有过阈值的差异。本次不评估长期静止功耗。

| 场景 | 底图次数 | 前景次数 | 反射次数 | 总次数 | 总面积 (MP) | 面积降幅 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Tabs](tabs.json) | 379.5 → 3 ↓ | 379.5 → 3 ↓ | 1 → 1 | 760 → 7 ↓ | 85.37 → 0.69 ↓ | 99.2% |
| [TabBar](tab-bar.json) | 223 → 225 | 207 → 9 ↓ | 4 → 4 | 434 → 238 ↓ | 95.95 → 52.53 ↓ | 45.3% |
| [Tabs hybrid](tabs-hybrid.json) | 351.5 → 282.5 ↓ | 347.5 → 3 ↓ | 4 → 4 | 703 → 289.5 ↓ | 78.3 → 31.8 ↓ | 59.4% |
| [TabBar hybrid](tab-bar-hybrid.json) | 213 → 216 | 204.5 → 9 ↓ | 4 → 4 | 421.5 → 229 ↓ | 91.14 → 48.56 ↓ | 46.7% |
| [Tabs frosted](tabs-frosted.json) | 414 → 317.5 ↓ | 410 → 3 ↓ | 4 → 4 | 828 → 324.5 ↓ | 92.38 → 35.75 ↓ | 61.3% |

| 场景 | mipmap 次数 | 上传耗时 | 复制耗时 | 脚本总耗时 | 每次复制对应的脚本耗时 |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Tabs](tabs.json) | 411 → 37.5 ↓ | 414.55 → 3.35 ↓ | 153.35 → 193.55 ↑ | 2963.45 → 2640.3 ↓ | 7.81 → 6.39 ↓ |
| [TabBar](tab-bar.json) | 363 → 151 ↓ | 157.5 → 104.65 ↓ | 277.8 → 279.45 | 3068.9 → 3079.45 | 4.76 → 4.82 |
| [Tabs hybrid](tabs-hybrid.json) | 384 → 317.5 ↓ | 430.75 → 231.7 ↓ | 140.2 → 152.85 | 3038 → 2845.15 ↓ | 8.62 → 7.61 ↓ |
| [TabBar hybrid](tab-bar-hybrid.json) | 352.5 → 141.5 ↓ | 153.25 → 101.05 ↓ | 279.15 → 279.35 | 3085.65 → 3077.75 | 4.89 → 4.81 |
| [Tabs frosted](tabs-frosted.json) | 477 → 68 ↓ | 450.6 → 211.25 ↓ | 159.8 → 170.35 ↑ | 2894.85 → 2698.15 ↓ | 6.98 → 6.43 |

| 场景 | 按下到首次绘制 | 按下到下一帧 | 帧间隔 P95 | 最大间隔 | 最慢帧脚本 |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Tabs](tabs.json) | 171.8 → 168.5 | 176.65 → 175.45 | 12.5 → 12.5 | 114.1 → 114 | 55.8 → 50.65 |
| [TabBar](tab-bar.json) | 25.25 → 24.75 | 125.85 → 126.7 | 15.7 → 15.7 | 121.9 → 123.5 | 60.45 → 61.55 |
| [Tabs hybrid](tabs-hybrid.json) | 135.15 → 136.05 | 171.3 → 170.65 | 12.6 → 12.55 | 109.4 → 107.85 | 50.25 → 47.15 |
| [TabBar hybrid](tab-bar-hybrid.json) | 26.45 → 24.65 | 126.6 → 123.05 | 15.72 → 15.7 | 121.9 → 120.3 | 59.8 → 58.8 |
| [Tabs frosted](tabs-frosted.json) | 132.9 → 134.3 | 166.9 → 166.25 | 12.5 → 12.45 | 104.7 → 103.1 | 47.4 → 42.6 |

## 视觉与交互

[固定时钟直接对比](direct.json) · [基线自比](repeat.json) · [双基线检查](pixels.json) · [差异帧明细](diagnostics.json) · [页面栅格化复核](raster.json)

- 五组各 253 帧。录制时等待着色器就绪，固定动画时钟和输入时间戳。截图和画布逐帧比对，阈值为零。正式计时不等待着色器、不读取 GPU 像素。
- 开发版最初在选项更新时额外刷新了反射图，导致默认和 hybrid Tabs 拖动中分别出现 23、34 帧差异。改为只请求重绘后，三组 Tabs 的 759 帧截图和 Canvas 哈希全部一致。
- 常规 GPU 页面栅格化下，直接对比有 11/1265 帧不同。未优化版本跨启动自比有 13 帧不同。加入第二组基线后，默认 TabBar 也通过，剩 hybrid TabBar 两帧。第 61 帧与第一组基线仅有 6 个像素相差 1 个色阶，与第二组基线截图相同，透镜画布哈希仍不同。继续重录两次基线，该帧出现多个画布哈希。第 94 帧两个画布均相同，页面截图 16436 个像素不同，其中 16358 个只差 1 个色阶，最大差 30。基线自比也出现相同区域的截图波动。该结果不能表述为常规 GPU 录制逐像素全通过。
- 追加 `--pages tab-bar,tab-bar-hybrid --cpu-raster`，保留 WebGL，禁用页面 GPU 栅格化和局部栅格化。两组 506 帧中，直接对比有 2 帧合计 17 个像素不同，最大差 2。该设置下[基线自比](raster-repeat.json)也在 hybrid 第 61 帧出现差异。[加入第二份基线](raster-pixels.json)后该帧仍有画布哈希差异，默认 TabBar 第 151 帧仍有 15 个像素不同。没有发现持续性差异或错误的选中态，但不能排除微小的渲染差异。

## 检查与限制

- [交互专项](../../kit/check-tabs.mjs)覆盖键盘、鼠标、快速折返、取消、禁用项、按住透镜替换并恢复中英文文字及 SVG、静态刷新、无 DOM 变化的实时 Canvas、深色竖排、尺寸变化、重新挂载、WebGL 上下文丢失和新引擎、减少动态效果和禁用 WebGL2。
- `npm run check`、`npm run build`、`node perf/kit/check-glass.mjs` 和 `node perf/kit/check-tabs.mjs` 均通过。[回归日志](regression.txt)包含两套浏览器测试的输出。网站构建仍有超过 500 kB 的分块提示。
- 试跑发现原测试页水平溢出导致 TabBar 视口变为 404 × 800。已修改测试页容器并重新构建双方，试跑未进入正式统计。双基线检查没有修改像素阈值。尚未验证真实移动设备、Safari 或生产站整页场景。

## 重建本轮基线

仓库起点是 `a58f2a88d65053f55ad84aa96d101c45d6d03950`，当时前三阶段仍在工作树里。直接检出该提交会丢掉前三阶段优化。以下命令在第四阶段对应的工作树中运行，使用新的临时目录，仅在快照里还原四个文件。引擎的[还原补丁](restore-engine.patch)保留了第一阶段的着色器拆分。

```powershell
New-Item -ItemType Directory -Force perf/out/tabs/baseline/src
Copy-Item src/components perf/out/tabs/baseline/src -Recurse
git apply --directory=perf/out/tabs/baseline perf/results/tabs-20261226/restore-engine.patch
node -e "const fs=require('node:fs'),cp=require('node:child_process'); for(const file of ['GlassTravelLens.vue','paint-options.ts','tab-bar.ts']) {const name='src/components/upstream/'+file;fs.writeFileSync('perf/out/tabs/baseline/'+name,cp.execFileSync('git',['show','a58f2a8:'+name]))}"
```

接着按[基准说明](../../README.md#tabs-and-tabbar)构建与运行。本次加载的 JS 文件 SHA-256 如下。

- A `332e42aebe39215b87191b947df3d17324b28f89378f2cf2c31573584f62c404`
- B `2bfebafcca569412988ffc39aa4e56edd1469d66169a7c3b7e120e299bb60cad`
