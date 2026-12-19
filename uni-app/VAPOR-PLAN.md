# LiquidGlass · uni-app x 蒸汽模式 Android 验证计划

2026-12-19 · Android 调试基座已对照，正式 APK 对照待测

**先验证一张卡片能否实时折射滚动背景，再决定是否迁移四个组件。** 最终在同一部手机上用两个正式 APK 对照，判断能否保留现有液态效果，同时减少切页停顿和拖动延迟。

目前以 [uni-app x 蒸汽模式工程](../uni-app-x/README.md) 验证组件，[App-Vue 工程](README.md) 保留为基线。滚动背景取样和原版潮汐页的四个组件已在 Android 调试基座运行，详见[真机记录](../uni-app-x/ANDROID.md)。下文保留原定实验步骤。漫游已按原来的 23 类组件在同一台手机的两个标准基座上验证，详见[四轮对照与边界](../perf/results/uni-android-20261219/README.md)。更新后的保存波纹、浮层取样、反射和手势详见[特效与性能复测](../perf/results/uni-android-vapor-motion-20261219/README.md)。正式 APK 和其他平台仍待验证。

## 1. 要解决的卡顿

[此前的真机记录](INTERACTION.md)来自小米 M2006J10C、Android 12、120 Hz、WebView 99 和 HBuilderX 标准基座。连续切页 9 次，窗口帧率中位数为 81 FPS，最差一次相邻帧间隔达 255 ms。另开探针观察一次切页的统计窗口，记录到 417 次位置读取、405 次样式读取、25 次纹理上传和 84 次画布复制。这些次数提示了排查方向，尚不能确定耗时占比。

当前[漫游入口](src/pages/roam/index.vue)通过 renderjs 挂载整棵 Vue 视图树。[背景快照](../scripts/uni/components/upstream/dom-snapshot.ts)读取 DOM，[玻璃引擎](../scripts/uni/components/upstream/engine.ts)上传纹理、计算折射并输出画面。只将整页装入新的 WebView，仍会保留这些步骤。

本轮以 [`5f26db2`](https://github.com/TuDouPn/LiquidGlass-Vue/commit/5f26db20e2779297bdac361c8692d43eea2f52ec) 为源码起点，重新测量正式 APK。旧记录只用于选择场景。若能取得实际卡顿的 APK，先记录其版本、设备和复现动作，单列结果。

## 2. 先确认技术边界

| 官方能力 | 对本项目的影响 |
| --- | --- |
| [蒸汽模式](https://doc.dcloud.net.cn/uni-app-x/app-vapor.html)从 HBuilderX 5.21 起支持 Android | 新建 uni-app x 工程，启用蒸汽模式。官方的元素创建和长列表成绩不能推算折射帧率。 |
| [迁移指南](https://doc.dcloud.net.cn/uni-app-x/uniapptox.html)说明 App 端不支持 renderjs | 页面用组合式 API 和原生视图。复用控件参数、弹簧数学和交互规则，重写 DOM 测量与绘制部分。 |
| Android 蒸汽模式从 5.25 起支持 [backdrop-filter: blur()](https://doc.dcloud.net.cn/uni-app-x/css/backdrop-filter.html)，[glass-effect-view](https://doc.dcloud.net.cn/uni-app-x/component/glass-effect-view.html) 仅支持 iOS | 用毛玻璃作为降级方案和开销对照。验收液态效果时必须能看到背景线条随曲面弯折。 |
| [native-view](https://doc.dcloud.net.cn/uni-app-x/component/native-view.html) 可绑定 Android View，App 端不支持在里面放子组件 | 尝试用 UTS 插件绑定绘制层，文字、图标和交互控件放在同级前景层。先验证层级、裁剪与触摸穿透。 |
| [AGSL RuntimeShader](https://developer.android.com/develop/ui/views/graphics/agsl) 需 Android 13 及以上 | 旧测试机是 Android 12。优先探测 OpenGL ES 3.0 和可用纹理输入，Android 13+ 再考虑 AGSL。 |

## 3. 建议架构

**页面管理业务状态，原生端处理连续手势和弹簧动画，GPU 只绘制玻璃。** 背景图像留在原生端，页面与插件之间只传尺寸、材质参数和交互结果。下图是待验证的设计，虚线标出 P0 的关键问题。

```mermaid
flowchart TD
    Page["uni-app x 蒸汽模式页面"]
    UI["原生 UI 组件与业务状态"]
    Bridge["UTS 插件与 native-view"]
    Motion["原生手势与弹簧动画<br/>帧调度"]
    Scene["背景层 · 图片或滚动列表"]
    Input["原生背景取样与纹理缓存"]
    Shader["液态玻璃着色器<br/>OpenGL ES 3.0 或 AGSL"]
    Glass["玻璃层<br/>折射、色散、高光与阴影"]
    Front["前景层<br/>文字、图标与交互控件"]
    Output["屏幕合成"]

    Page --> UI
    UI --> Scene
    UI --> Front
    UI -->|布局与材质参数| Bridge
    Bridge --> Motion
    Front -->|触摸输入| Motion
    Motion -->|交互结果| UI
    Motion -->|位置、形变与光照| Shader
    Scene -.->|仅取背景像素，待验证| Input
    Input --> Shader
    Shader --> Glass
    Scene --> Output
    Glass --> Output
    Front --> Output
```

### 一次滑动如何更新画面

以 [GlassSlider](src/components/glass-slider/glass-slider.vue) 为例，保留现有的 `min`、`max`、`step`、`v-model` 和 `change` 约定。

1. **挂载**　页面将控件边界、屏幕像素比和材质参数交给 UTS 插件。插件绑定 Android 绘制视图，统一背景、控件和触点的坐标。背景在底层，玻璃居中，文字和图标在最上层，避免前景被重复折射。
2. **按下与拖动**　原生手势处理器接收触点。每帧先按最新位置更新滑块和本地读数，再计算弹簧形变与高光。背景静止时复用已覆盖区域的纹理，只移动取样位置。滚动、内容变化或移出缓存范围时才更新所需区域。
3. **松手或取消**　正常松手时按步长对齐，向页面各发送一次 `update:modelValue` 和 `change`。手势取消时恢复已提交的值。回弹由原生端完成，静止后停止请求帧。
4. **隐藏与恢复**　页面进入后台时暂停绘制。恢复后重新核对尺寸与背景，必要时重建 GPU 资源。页面卸载时清理手势监听、帧回调和纹理。

### 渲染器如何选择

- **P0 先做单卡片。** 在 Android 12 测试机上先验证 OpenGL ES 3.0 路径。Android 13 及以上可另测 AGSL。两条路径都需要可用的背景输入，着色器本身不能保证拿到背后的列表像素。
- **P1 再评估共享纹理。** 多个控件看到同一背景、坐标和裁剪一致时，尝试让它们读取同一份背景纹理。不同滚动容器或遮挡关系复杂时分开取样。分别记录纹理更新次数、复制面积和帧间隔，确认收益后再合并绘制层。
- **降级时保留交互。** 无法取得有效背景或初始化渲染器失败时，优先使用背景模糊，仍不可用时显示半透明底色。测试页标明实际路径和原因，单独统计降级结果。

### 现有代码如何复用

| 现有实现 | 迁移到蒸汽模式的内容 |
| --- | --- |
| [玻璃引擎](../scripts/uni/components/upstream/engine.ts) | 保留曲面折射、边缘色散、高光和阴影的计算思路与材质参数。按选定的 GPU 接口改写着色器和纹理管理。 |
| [弹簧运动](../scripts/uni/components/upstream/spring-motion.ts) 与 [帧调度](../scripts/uni/components/upstream/frame.ts) | 沿用弹簧参数和交互优先策略，用原生帧时钟推进动画。 |
| [背景快照](../scripts/uni/components/upstream/dom-snapshot.ts) 与 [共享画布](../scripts/uni/components/upstream/controls/glass/stage.ts) | 保留取样范围和共享条件的判断思路。重新实现原生背景获取、图层裁剪与合成，移除对浏览器 DOM 和 Canvas 的依赖。 |

## 4. 实施顺序与停止条件

### P0 · 先做一个能判定成败的场景

1. 保留 `uni-app/`，另建同级 `uni-app-x/`。两边共用同一张方格图、文字、彩色图片、布局尺寸和操作顺序。测试页显示构建号、当前渲染方式和降级原因。
2. 先让一张固定位置的 GlassCard 折射已知图片。随后把图片换成可滚动的原生列表，卡片下方同时经过文字和色块。分别检查静止、慢滚、快速反向和滚动停止后的画面。
3. 验证能否拿到玻璃后方的内容、排除玻璃自身、对齐滚动坐标，并在背景变化时更新纹理。记录取样耗时、上传次数、复制面积和内存。避免每帧整屏截图、像素读回或通过 JS 传整张位图。
4. 保留三个可切换的状态，分别为关闭特效、仅背景模糊、实时折射。切换时保持内容和动画一致，区分页面更新与玻璃绘制的开销。

**通过条件**　真实列表上的线条能连续弯折，滚动停止后无错位、重复文字、黑块或旧画面，前景文字始终清晰。切后台再回来能恢复显示。

**停止条件**　如果只能折射事先提供的图片，就将能力限定为指定背景。若真实页面仍依赖逐帧整屏复制，先解决背景来源或保留 App-Vue，暂缓批量移植。降级为模糊时单独记录。

### P1 · 复刻四组件波形页

按现有[波形页](src/pages/index/index.vue)复刻交互，保持相同的颜色、尺寸、动画时长和波形数量。先对齐单组件，再测试同页联动。

| 组件 | 真机操作 | 必须满足 |
| --- | --- | --- |
| GlassCard | 切换静态、动态背景，滚动列表 | 折射跟随背景，圆角不裁切，文字不参与折射 |
| GlassButton | 连点 10 次，按下后移出并取消 | 按压和回弹跟手，取消不误触，阴影无残留 |
| GlassSwitch | 连切 10 次，再由按钮切换动效 | 开关、按钮文案与波形一致，静止后停止持续重绘 |
| GlassSlider | 0 到 100 往返 5 次，中途反向、松手 | 滑块、数字和波形同步，最终值正确，不重复提交 |

记录单个控件和同页联动各自的结果。只有多控件测试显示合成开销明显时，再试共享绘制层和局部刷新。

### P2 · 复现漫游切页

在两边做同样的精简三面板页，保留相同条目数、图片、玻璃数量与面板保留策略。按「路线 → 行囊 → 计划 → 路线」连续操作三轮，共 9 次切换。将首次进入与重复切换分开统计。检查目标页、选中态、隐藏面板是否继续绘制。完整漫游与精简页的数据分开保存。

## 5. 真机测试操作单

### 现在可以做的准备

- [ ] 记录手机型号、Android 版本、屏幕实际刷新率、WebView 版本、HBuilderX 版本和原 APK 的卡顿步骤。
- [ ] 打开 USB 调试并授权测试电脑。安装 Android Platform Tools 后执行 `adb devices -l`，确认目标设备状态为 `device`。
- [ ] 如需重建现有 App-Vue 对照包，在仓库根目录执行以下命令。产物在 `uni-app/dist/build/app/`，还需通过 HBuilderX 完成正式 APK 打包。

```sh
npm ci
npm --prefix uni-app ci
npm --prefix uni-app run build:app
```

### 连接 HBuilderX

1. 用支持上述能力的 HBuilderX 打开 `uni-app-x/` 工程。确认在 `manifest.json` 可视化首页勾选蒸汽模式。当前原型使用 5.39，运行时选择字节码目标。
2. 选择运行到 Android 真机，先检查测试页显示的渲染方式。若插件新增原生依赖、资源或 Gradle 配置，按 [UTS 插件说明](https://doc.dcloud.net.cn/uni-app-x/plugin/uts-plugin.html)制作并选择自定义基座。
3. 跑完 P0 至当前阶段的功能检查，包括连续切换、锁屏恢复、前后台切换和页面退出重进。记录异常发生的步骤、截图或短视频。
4. 功能通过后，分别安装 A（App-Vue）和 B（蒸汽模式）的 **Release APK**。使用不同测试包名方便交替运行，固定版本和测试数据。调试基座只做功能排查。

### 正式对照

- 同一台手机、相同亮度和刷新率、相同电源状态，关闭录屏，避开温控降频。各预热一次，随后按 A/B、B/A、A/B、B/A 跑四轮，每轮两版都从同一页面状态开始。
- 每版依次测动态背景滚动、滑块往返、切页 9 次。关闭动效并等待 5 秒，再静置 12 秒检查持续绘制和 CPU。首轮冷启动另记。动作未触发、页面未到位、设备切换刷新率时标记无效并补测，保留失败原因。
- Android 12+ 可用 [Perfetto FrameTimeline](https://perfetto.dev/docs/data-sources/frametimeline) 查看应用与合成器的帧。确认跟踪覆盖实际目标图层。独立 SurfaceView 可能缺失，改用可读取的 SurfaceFlinger 呈现时间或外部高速录像交叉验证。若数据缺失，标为未测。
- 旧版 [WebView 探针](../scripts/uni/perf/webview.mjs)依赖浏览器调试接口，只用于分析 A。两版统一使用系统呈现时间比较。每次操作从按下起取 800 ms，用同一台外部高速相机同时拍摄手指和屏幕，另计触屏到首个可见变化的时间。没有录像时将该项标为未测。连续拖动统计整个手势。排除动画结束后的静止间隔，避免把停止绘制当作卡顿。

## 6. 如何决定是否继续

以下是首轮建议标准，尚无正式 APK 性能对照结果。主比较采用相同画质的实时折射版本，分别计算每轮数据，再取四轮中位数。

| 检查项 | 建议标准 |
| --- | --- |
| 功能和画质 | P0、P1、P2 操作均成功。无误触、重影、错位和静默降级。 |
| 切页卡顿 | 每轮取 9 次切换各自最长帧间隔的中位数，B 相比 A 缩短至少 20%。另报最差一次及超过 100 ms 的停顿次数。 |
| 拖动与响应 | 拖动时帧间隔 P95 和切页首次可见响应的中位数，B 相比 A 均不恶化超过 10%。P95 表示 95% 的间隔不超过该值。 |
| 稳定性 | 连续进出页面 10 次无崩溃或黑屏，静置后无持续玻璃重绘，记录内存峰值与退出后的变化。 |

达标后再扩展到完整漫游页。若只有毛玻璃版明显改善，单独评估轻量模式。若两版差异小于轮次波动或关键数据缺失，暂不决定迁移。

### 记录模板

每个场景、每轮、每版各填一行。切页另附每次操作的最长帧间隔，保留 9 个原始读数。另附设备信息、两版提交号、APK 校验值、构建方式、原始跟踪文件位置和异常复现步骤。

| 轮次 / 版本 | 场景 / 渲染方式 | 成功次数 / 总数 | 首次可见响应 ms | 帧间隔 P95 ms | 最长间隔 ms | 超过 100 ms 次数 | 内存峰值 MiB | 备注 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 / A | | | | | | | | |
| 1 / B | | | | | | | | |
