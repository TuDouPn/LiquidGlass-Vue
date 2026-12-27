# 第六阶段 · 可见性与跨域背景隔离

2026-12-26，全量生产构建，Vue 0.9.0 本地工作区。A 是 `a58f2a8` 上完成前五阶段后的未提交工作区快照，B 在其上加入本轮修复。直接检出 `a58f2a8` 会丢掉 A 已有的五阶段优化。两边沿用相同依赖、默认材质与交互。

## 故障对照

- [Button 基线](background-a.json)和[修复版](background-b.json)均在浅色、深色下运行。测试向同一元素的观察回调送入先离开、后进入的记录。A 等待 3.2 秒后仍无 `data-glass-ready`，补发单条进入通知后才就绪。B 首批通知后就能就绪，反向通知令其停止绘制，再次进入能恢复。此测试控制通知顺序，不能推断日常滚动触发频率。
- 两个回环端口分别提供应用和图片。先把允许 CORS 的图片画入 Canvas，再把未授权的跨域图片画到同一个 Canvas，确认读回确实被浏览器拒绝。A 继续采集并在两种主题下均抛出了未捕获的 `SecurityError`。B 拒绝采集该来源，同一快照中的可读图片继续绘制，重设画布宽度并重绘后该来源恢复。计数仅用于验证路径，不能用于比较速度。
- 另一次独立注入绕过正常采集，直接污染待上传的内部图层。B 在每种主题下各捕获一次预期的安全异常并清空图层，后续上传恢复正常。测试没有禁用浏览器的跨域检查。另用内存生成的短 WebM 保持视频元素和网址不变，将请求模式在匿名 CORS、普通请求和匿名 CORS 间切换。两种主题均确认浏览器的实际读取权限随之改变，允许读取时参与采集，普通跨域请求时跳过，再授权后恢复，旁边图片持续绘制。未覆盖第三方地图、真机或其他浏览器。
- [Badge 与 Thinking Orbs](components.json)在受控通知下比较相隔 300 ms 的画布内容。A 进入时停绘、离开时仍绘制，B 按最终可见状态绘制、暂停并恢复。
- B 在异常之后用触摸和空格键分别切换 Button，A、B 均在两种主题下选择 Select 第二项并确认显示内容、表单值 `express` 及弹层关闭。性能套件本身未对这两页的业务结果做逐轮断言，交互结果由独立回归脚本检查。
- `npm run build`（含 `npm run check`、静态资源及库构建）、`node perf/kit/check-glass.mjs` 与 `node perf/kit/check-tabs.mjs` 通过。覆盖表单、焦点、触摸、拖动取消、动态背景、深色模式、减少动态效果、上下文丢失与无 WebGL2 降级。

## 性能

Chrome 触屏模拟，393 × 780，DPR 2，CPU 降速 6 倍，GPU 全速。每次新建浏览器，四轮交替 A/B、B/A。按 [stats.mjs](../../kit/stats.mjs) 取中位数，变化需同时超过基线 3 倍 MAD 与 5%，且四对方向一致。`same` 仅表示未达到判定门槛。首次玻璃是页面探针记录的第一次玻璃绘制，不能直接等同于指定按钮或弹层的就绪时间。

[最终四轮对照及逐轮数据](result/ab.json)共 16 个有效样本，均有对应的输入、绘制与后续帧，无上下文丢失、WebGL 错误或控制台警告及错误。两项指标达到改善门槛，均来自 Select。没有指标达到回退门槛。

| 指标 | Button A | Button B | Select A | Select B |
| --- | ---: | ---: | ---: | ---: |
| 页面首次玻璃绘制 (ms) | 3855.05 | 3506.55 | 2744.70 | 2603.85 |
| 加载期阻塞时间 (ms) | 2346 | 2172.50 | 2157 | 2253 |
| 加载期同步操作累计 (ms) | 41.80 | 43.35 | 32.65 | 35.20 |
| 输入到绘制 (ms) | 49.55 | 44.25 | 64.10 | 73.20 |
| 输入到下一帧 (ms) | 57.85 | 52.75 | 71.80 | 81.00 |
| 交互期间帧间隔 P95 (ms) | 17.20 | 17.15 | 40.627 | 39.625 |
| 交互期间上传次数 | 17.5 | 17 | 4 | 4 |

- Select 页面首次玻璃绘制提前 140.85 ms（5.13%），四对均更快，略超过 137.235 ms 的门槛。编译开始至玻璃绘制从 1322.25 降至 1127.90 ms（14.70%）。这两项计时有重叠，不能相加。Select 输入到下一帧中位数增加 9.2 ms，加载期阻塞增加 96 ms，均未过门槛。Button 首次绘制只有两对更快，其余变化均未过门槛。
- [第一版](ab/ab.json)的 Select 加载期同步操作耗时从 33.35 增至 157.25 ms。后续试过[只读取边界外像素](final/ab.json)、[单独重测 Button](button/ab.json)和[每次都读取画布内像素](verified/ab.json)。这些都是排查记录，部分样本与功能测试重叠。最终性能结论只采用 `result/` 这一批串行采样。
- 最终方案保留每个来源的首次独立采样。对已采样的画布和视频，每次仍绘制到独立的 1×1 检测画布，并在其边界外请求透明像素，让浏览器检查来源权限，减少同步读回。弱集合只记录是否完成过首次采样。没有跨帧复用动态来源的安全结论。静态图片按网址、CORS 模式和重新加载事件失效。未测多路高清视频或密集外部画布下的开销。

## 视觉对照

[最终五页对照](verified-pixels.json)共 837 帧，整页截图和每张 2D Canvas 的哈希逐帧一致，无页面异常或未载入图片。该比较使用默认示例、触屏视口和冻结动画时钟，等待着色器就绪，像素容差为零。亮暗主题的专项故障注入另测。

| 页面 | 帧数 | 不同帧数 |
| --- | ---: | ---: |
| Button | 115 | 0 |
| Select | 191 | 0 |
| Badge | 201 | 0 |
| Slide to Confirm | 157 | 0 |
| Tabs | 173 | 0 |

**Tabs 的重复录制有波动。** 同一最终构建的[另一次录制](tabs-candidate.json)出现 37 帧动画差异，合计 630 个像素，单通道最大差 1/255。静止帧、动作结束后的选中状态和回归脚本均正常。不能保证每次启动浏览器都逐像素相同。

[诊断记录](tabs-diagnostic.json)中的 `frames-a` 是[基线](tabs-frames-a-hashes.json)，`candidate` 与 `verified` 分别是最终构建的[早一次录制](tabs-candidate-hashes.json)和[整组复测](tabs-verified-hashes.json)。每行依次为帧编号、截图哈希和透镜画布尺寸及哈希。仅改变基线页面的栅格化设置（`raster-a`）也能在同样的 37 帧得到另一组透镜哈希。额外记录前十帧（`gl-5221` 与 `gl-5222`）的浮点 uniform、视口、绘制参数与上传尺寸，两组各 674 次，两个 `uMix` 数值在转为单精度后也相同。此检查没有比较纹理的所有源像素，无法据此确认波动的唯一成因。

其余 `pixels.json`、`repeat-*.json`、`tabs-repeat.json` 和 `raster.json` 是中间方案的排查记录，不计入最终五页对照。

## 复测命令

将两个生产构建分别放在 `perf/out/phase6/a` 和 `dist`，各用一个终端运行 `node perf/lib/serve.mjs perf/out/phase6/a 5221` 和 `node perf/lib/serve.mjs dist 5222`。按顺序运行下列命令，避免功能测试和性能采样重叠。

```sh
npm run perf:ab -- --a http://127.0.0.1:5221 --b http://127.0.0.1:5222 --pages select,button --rounds 4 --dpr 2 --out perf/out/phase6/ab
node perf/kit/check-visibility.mjs http://127.0.0.1:5221 --baseline --out perf/out/phase6/background-a.json
node perf/kit/check-visibility.mjs http://127.0.0.1:5222 --out perf/out/phase6/background-b.json
node perf/kit/check-visibility-components.mjs perf/out/phase6/components.json
npm run perf:frames -- --url http://127.0.0.1:5221 --dir perf/out/phase6/frames-a --pages button,select,tabs,slide-to-confirm,badge --dpr 2 --wait-shaders
npm run perf:frames -- --url http://127.0.0.1:5222 --dir perf/out/phase6/frames-b --pages button,select,tabs,slide-to-confirm,badge --dpr 2 --wait-shaders --like perf/out/phase6/frames-a
npm run perf:pixels -- perf/out/phase6/frames-a perf/out/phase6/frames-b --json perf/out/phase6/pixels.json
```
