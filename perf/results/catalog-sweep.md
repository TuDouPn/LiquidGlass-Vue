# 首页转场与组件页滚动的 GPU 内存

2026-12-14 · Apple M4 Pro · Chrome 159.0.8154.59 · Metal · 对照为 `v0.5.1`（`78722c7`）的生产构建，本地版本包含转场缓冲释放、大视口 WebGL 直出转场（绕过 `document.startViewTransition`）与组件目录滚动优化。

## 根因与改动

在旧版 `v0.5.1` 中，高分桌面窗口下从首页滑入组件页存在三类叠加的 GPU 显存开销：

1. **高分屏 View Transition 峰值**：`document.startViewTransition()` 在高分大窗口下会抓取多张全 DPR 根快照与过渡伪层，并促使 Chrome 合成器同时保留新旧两页的大量瓦片（`cc/tile_memory` 暴增约 3 倍）。
2. **转场资源未及时释放**：转场结束后保留全屏快照画布与 WebGL 纹理/模糊帧缓冲；波浪播放期间，`glass-gather` 聚拢画布与临时 2D 截图画布仍与波浪纹理共存。
3. **目录滚动重复采样**：组件目录的背景光持续动画、滚动期间每帧重采随卡片一起移动的玻璃、且快照遍历整页 DOM。

本地版本做了以下改动：

- 当视口物理像素超过 200 万像素（例如高分桌面、MacBook Retina、4K/5K 窗口）时，`turnBehindWave()` 绕过 `document.startViewTransition()`，直接由 `WaveRenderer`（新增 `carryOld` 选项）在同一 WebGL 画布上绘制旧页、折射波浪并平滑透明释放到新页；小屏手机（如 393 × 780 @2x）保持原有 View Transition 路径。
- 聚拢与扫幕临时画面限制在约 150 万像素，复用单张 2D 截图画布并在上传 WebGL 后立即释放；波浪启动时提前释放 `glass-gather` 画布；转场结束时删除纹理与帧缓冲并缩回 1×1 画布，保留编译好的着色程序。
- 组件目录静止背景光、启用 `data-glass-scroll="settled"` 并在不透明卡片内按 `data-glass-snapshot-root` 限定采样范围（组件展开超出卡片时自动回退整页采样）。

## 桌面采样（1440 × 900，DPR 2）

[逐次记录](catalog-memory.csv)中 `a` 为 `v0.5.1` 基线、`b` 为本地版本，顺序为 `a1`、`b1`、`b2`、`a2`；`direct` 直接打开本地版本的组件页一次作路径参考。CPU 和 GPU 原速，每次启动独立无头 Chrome。表内为两轮中位数，单位 MiB，读取 Chrome 内存跟踪中 GPU 进程的 `gpu` 分配器总量（与任务管理器单标签页读数口径不同，也不等同于 GPU 利用率）。

| 采样时刻 | `v0.5.1` 基线 | 本地版本 | 降幅 |
| --- | ---: | ---: | ---: |
| 首页静置（`home`） | 267 | 220 | 18% |
| 切换就绪（`ready`） | 755.5 | 321.5 | **57%** |
| **波浪转场中（`wave`）** | **1060** | **475.5** | **55%** |
| 转场刚结束（`after`） | 974.5 | 399.5 | **59%** |
| 进入目录静置（`idle`） | 796 | 319.5 | **60%** |
| 连续向下滚动途中（`down`） | 1109.5 | 610.5 | **45%** |
| 连续向上滚动途中（`up`） | 1115.5 | 611 | **45%** |
| 回到顶部静置 4 秒（`rest`） | 1006.5 | 520.5 | **48%** |

本地版本直接打开组件页时，`idle` 为 122 MiB，`down / up` 为 357 / 346 MiB，`rest` 为 315 MiB。大窗口（2560 × 1300，DPR 2）的 8 轮连续滚动数据见 [catalog-scroll.md](catalog-scroll.md)。

## 手机模拟回归（393 × 780，DPR 2，6× CPU 降速）

[四轮逐项数据](catalog-sweep.csv)采用仓库的 `perf/kit/ab.mjs`，393 × 780、DPR 2、触控、CPU 降速 6 倍、GPU 原速，按 AB、BA、AB、BA 交替 4 轮。两组场景共 16 次全部有效，WebGL 和控制台错误均为零；`home-to-catalog` 8 次滑动均滚动 469 CSS px。

| 场景与指标中位数 | `v0.5.1` 基线 | 本地版本 | `stats.mjs` 判定 |
| --- | ---: | ---: | --- |
| `home-to-catalog`：首次滚动 1.5s 慢帧（`catalog.afterFlingLate`） | 13 | 8.5 | 改善 |
| `home-to-catalog`：帧间隔 P95（`motion.gapP95`） | 33.4 ms | 31.24 ms | 改善 |
| `home-to-catalog`：最大帧间隔（`motion.gapMax`） | 558.3 ms | 508.25 ms | 改善 |
| `home-to-catalog`：总慢帧数（`motion.late`） | 18.5 | 12 | 改善 |
| `home-to-catalog`：脚本 P95 / 累计（`motion.scriptP95` / `scriptSum`） | 20.20 / 1462 ms | 15.49 / 1235.25 ms | 改善 |
| `home-to-catalog`：页面快照 / WebGL 绘制（`motion.dd` / `draws`） | 142.5 / 344 | 122 / 321 | 改善 |
| `home-to-catalog`：边界读取 / 样式读取（`motion.rects` / `styles`） | 5609 / 5556 | 3449 / 3789 | 改善 |
| `home-to-catalog`：2D 绘制调用（`motion.draw2d`） | 488 | 412.5 | 改善 |
| `sweep`：帧间隔 P95（`motion.gapP95`） | 16.8 ms | 16.8 ms | 持平 |
| `sweep`：首屏加载与着色编译（`load.lcp` / `firstGlass` / `shaderMs`） | 710 / 1187.8 / 22.95 ms | 778 / 1310.2 / 25.35 ms | 增加 |

说明：`home-to-catalog` 共有 15 项指标达到显著改善、0 项回退；`sweep` 页运动期指标持平，但首屏加载指标（`load.fcp` / `load.lcp` / `load.firstGlass` / `load.shaderMs` / `load.longest` / `load.compileToGlass`）在该轮 6× CPU 降速测试中出现上升（着色编译增加约 2.4 ms，加载阶段亦易受机器负载波动影响）。

## 回归验证

- `npm run build`（类型检查、官网与组件库构建、静态资源校验）通过。
- `node perf/kit/check-glass.mjs` 全部 9 项回归通过。
- 桌面浅色/深色首页滑入组件页多帧画面、主题切换扫幕、多方向扫幕、转场中途滚轮打断及手机端 View Transition 路径均验证通过，无控制台或运行时报错。

## 复现

```sh
node perf/kit/catalog-memory.mjs http://127.0.0.1:5221
node perf/kit/catalog-memory.mjs http://127.0.0.1:5222
node perf/kit/catalog-memory.mjs http://127.0.0.1:5222 --direct
npm run perf:ab -- --a http://127.0.0.1:5221 --b http://127.0.0.1:5222 --pages sweep,home-to-catalog --rounds 4 --dpr 2 --out perf/out/ab
node perf/kit/check-glass.mjs
```
