# PR #18 后续改动验证

2026-12-30 · Apple M4 Pro · Chrome 159，ANGLE Metal · 393 × 780 触屏模拟，DPR 2，CPU 六倍降速，GPU 全速。

针对 [PR #18 原提交](https://github.com/TuDouPn/LiquidGlass-Vue/commit/9a8b019f11f73af37132b15a9657c20aa1f718f0) 和本次改动，使用同一套 [first-glass 夹具](../../fixtures/first-glass/) 和根目录依赖分别构建生产页面。每个场景四轮，依次为 AB、BA、AB、BA，每份样本新开 Chrome。32 个样本的目标操作、视口和绘制均有效，未记录 WebGL 或控制台错误。未测手机真机和 Safari。

| 指标，四轮中位数，单位 ms | 原提交 A | 新版 B |
|---|---:|---:|
| 按钮首次绘制 | 231.95 | 248.40 |
| 8 项选择框首次绘制 | 285.45 | 314.65 |
| 40 项选择框首次绘制 | 300.15 | 295.90 |
| 80 项选择框首次绘制 | 313.00 | 300.85 |
| 8 项按下至第二项可见 | 437.35 | 430.95 |
| 40 项按下至第二项可见 | 437.30 | 434.65 |
| 80 项按下至第二项可见 | 443.25 | 433.55 |
| 80 项按下至弹层首次绘制 | 141.10 | 165.20 |

[逐轮样本及判定](timings.json)中的全部指标均未达到[判定门槛](../../kit/stats.mjs)。这批数据不支持宣称冷启动加速或回退。页面中的选择框使用默认尺寸，首次绘制指首次画布复制；按下至可见包含动画。与上一批三方测试的抬手至绘制口径不同。

[着色器专项](../../kit/check-linking.mjs)保留真实 WebGL，延迟返回并行编译的完成信号。核对挂载和材质变更时的点击、保留旧画面、精确版本与兼容版本的不同完成顺序、一个候选失败和移除等待中的视图。旧实现只发起一个较大程序的链接，新增的双候选测试可复现这一点。更新版全部通过，没有在完成前读取链接状态或绑定程序。该检查不模拟特定 Windows 驱动的编译耗时。

[字段专项](../../kit/check-fields.mjs)覆盖桌面和触屏宽度，验证可访问名称、选择后和紧凑模式下的布局、尺寸变化、分层按钮、选项及搜索行。Chrome 通过 `CSS.forcePseudoState` 激活自动填充样式，检查高亮范围、错误状态、深色填充和强制颜色。

## 复现

从项目根目录运行。使用空的输出目录，保持 5221 和 5222 端口空闲。

```sh
d=perf/out/pr18-followup
mkdir -p "$d/base"
git archive 9a8b019 src/components perf/fixtures/first-glass perf/lib perf/kit | tar -xf - -C "$d/base"
root=$PWD
(cd "$d/base" && node perf/kit/first-glass.mjs build "$root/perf/out/first/a")
node perf/kit/first-glass.mjs build perf/out/first/b
node perf/kit/first-glass.mjs ab "$d/first" button select select40 select80
node perf/kit/check-linking.mjs
node perf/kit/check-fields.mjs
```

## 资源回收与回归检查

保留现有 2 秒离屏宽限，视图移除时也从滚动等待集合删除。用本机生产构建核对了以下行为。

- 按钮和滑块离屏 300 ms 后复用原背景，长时间离屏后分别约 2,004 ms 和 2,001 ms 释放中间画布，返回后可以操作。徽章的私有缩略图从 1,064 像素降为零，返回后恢复。选择框关闭后会卸载或释放隐藏画布，重新打开可再次选中。
- 引擎上下文丢失和重建三轮通过。玻璃交互、视图故障隔离、转场和字段检查通过。安装本地 tarball 后验证了 Bundler、NodeNext、SSR 和浏览器交互。
- [导航纹理检查](../../kit/check-tabs.mjs)曾因测试页横向溢出而在不同尺寸的背景上对比。记录到调整尺寸后背景为 475 × 943，重挂载后为 402 × 796。仅在测试页裁剪横向溢出，增加两次背景尺寸断言，均为 393 × 780。未修改纹理哈希断言，默认硬件加速下复测通过。
- 中英文生产页面已验证三档尺寸、示例代码和 Markdown 导出。自动填充采用浏览器伪类模拟，没有使用保存的用户资料。
