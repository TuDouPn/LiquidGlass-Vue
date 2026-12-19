# LiquidGlass · uni-app x 蒸汽模式

这里是 [App-Vue 漫游](../scripts/uni/roam/Roam.vue) 和 [潮汐](../uni-app/src/pages/index/index.vue) 的 Android 蒸汽模式验证工程。默认打开[漫游](pages/roam/index.uvue)。右上角「⋯」菜单可重置本次测试。单独验证[潮汐](pages/wave/index.uvue)时可指定启动页 `pages/wave/index`。潮汐右上角的 **UNI-APP X** 打开[滚动取样页](pages/index/index.uvue)。本工程使用 Android 原生视图和 OpenGL ES，不加载 WebView。当前测试不读取或写入用户保存的行程。

## 漫游测试页

[生成器](../scripts/uni/sync-roam.mjs) 从原来的 `Roam.vue` 提取行程默认值、目的地、搜索、行囊、路线、打卡、预算和保存流程，生成 [model.uts](pages/roam/model.uts)。它还把原来的 `Scene.vue` 和图标预渲染为 Android 图片。运行工程时直接加载生成文件。模型和图片需要更新时在仓库根目录运行以下命令。生成图片需要根目录与 `uni-app` 的 npm 依赖和本机 Chrome。

```sh
node scripts/uni/sync-roam.mjs
node scripts/uni/sync-roam.mjs --check
```

三个面板保留各自的布局和纹理，非活动面板以绝对定位和 `visibility: hidden` 避开交互和文档高度计算。对照[原用例](../scripts/uni/perf/roam.mjs)，页面使用以下 23 类 LiquidGlass 组件。

| 场景 | 组件与操作 |
| --- | --- |
| 顶部 | Tabs 切换三个面板。Menu 切换时间、顺序或显示 Dialog。 |
| 封面与行程 | Carousel 切换泸沽湖、大理和喀纳斯。Badge 更新地区与里程。Card 和 Counter 显示日期、人数与总预算。 |
| 路线 | Search 搜索 12 条目的地与景点。SwipeList 左滑打卡，Toaster 反馈结果。Popover 选择出行方式。Button 打开计划。 |
| 行囊 | Input 添加物品，Checkbox 切换已装状态，DropdownMenu 批量操作，SlideToConfirm 仅在已装物品时接受确认。 |
| 计划 | ButtonGroup 调整人数，DateReel 滚动年月日，Select 选择出行方式，Slider 松手更新预算，Switch 切换保险状态，Accordion 展开提示，ActionButton 等待保存后回到路线。 |

[特效补齐后的真机对照](../perf/results/uni-android-vapor-motion-20261219/README.md) 包括逐帧数据、复跑步骤和适用边界。之前的[首轮移植记录](../perf/results/uni-android-20261219/README.md)保留作历史对照。

## 在手机上运行

用 HBuilderX 打开本目录，选择 Android 标准基座、蒸汽模式、字节码编译目标。已在 HBuilderX 5.39 上使用 Android UTS 扩展和 Kotlin 混编运行。工程不需要在这个目录安装 npm 依赖。使用 PowerShell 时，在仓库根目录执行以下命令。根据本机位置修改 HBuilderX 路径。

```powershell
$cli = 'D:\env\HBuilderX\cli.exe'
$project = (Resolve-Path .\uni-app-x).Path
adb devices -l
& $cli project open --path $project
& $cli launch app-android --project $project --deviceId (adb get-serialno) --playground standard --vaporRenderTarget bytecode
```

上面的命令针对单台已授权手机。首次安装基座时需在设备上允许安装。控制台会显示 `LiquidGlass | VUE3-VAPOR`，另开终端使用 `adb logcat -s LGVapor:I` 查看各组件的首帧、渲染路径和降级原因。取样日志中的 `recordUs` 是 CPU 记录背景绘制命令的平均微秒数，不包含整条 GPU 管线耗时。

## 渲染实现

| 组件 | 来源与适配 |
| --- | --- |
| [GlassCard](uni_modules/liquid-glass/components/glass-card/glass-card.uvue) | 沿用 [卡片光学参数](../scripts/uni/components/GlassCard.vue) 和移动端引擎的 GLSL。通过 `source` 指定背景视图的 id。插槽留在前景。 |
| [GlassButton](uni_modules/liquid-glass/components/glass-button/glass-button.uvue) | 沿用 [按钮](../scripts/uni/components/GlassButton.vue) 的透明、着色材质与 [GlassLayer](../scripts/uni/components/upstream/GlassLayer.vue) 的按压效果。当前覆盖文字按钮、点击、禁用和移出取消。 |
| [GlassSwitch](uni_modules/liquid-glass/components/glass-switch/glass-switch.uvue) | 移植 [开关](../scripts/uni/components/GlassSwitch.vue) 的轨道、透镜、点击、拖动、甩动判定与弹簧。 |
| [GlassSlider](uni_modules/liquid-glass/components/glass-slider/glass-slider.uvue) | 移植 [滑块](../scripts/uni/components/GlassSlider.vue) 的尺寸、按压形变、速度拉伸和步长计算。拖动只更新本地读数，松手且值改变才发送 `update:modelValue` 和 `change`。系统取消时回到上次提交值。 |

[同步脚本](../scripts/uni/sync-vapor.mjs) 直接读取 [engine.ts](../scripts/uni/components/upstream/engine.ts) 和 [runtime.ts](../scripts/uni/components/upstream/controls/glass/runtime.ts) 中的片元着色器，并从移动端组件、[physics.ts](../scripts/uni/components/upstream/controls/glass/physics.ts) 提取光学与运动常量。Android 上每个控件有独立的绘制表面，因此把批量绘制的参数块展开为单实例 uniform。修改来源后从仓库根目录同步并核对生成结果。

```sh
node scripts/uni/sync-vapor.mjs
node scripts/uni/sync-vapor.mjs --check
```

[UTS 入口](uni_modules/liquid-glass/utssdk/app-android/index.uts) 在 `native-view` 上绑定 Android View。[背景取样](uni_modules/liquid-glass/utssdk/app-android/GlassTexture.kt) 使用卡片或按钮大小的 Surface，排除前景和玻璃自身。[渲染器](uni_modules/liquid-glass/utssdk/app-android/GlassRenderer.kt) 在 GPU 上将外部纹理转为原着色器读取的 mipmap 纹理。开关和滑块复用两张轨道纹理，拖动时更新着色器参数。[原生交互](uni_modules/liquid-glass/utssdk/app-android/GlassControl.kt) 和 [弹簧](uni_modules/liquid-glass/utssdk/app-android/Spring.kt) 在设备端处理。上游许可见 [LICENSE.upstream](uni_modules/liquid-glass/LICENSE.upstream)。

## 漫游的动效与交互

- [GlassScene](uni_modules/liquid-glass/utssdk/app-android/GlassScene.kt) 只读取当前应用窗口。浮层在打开前通过 PixelCopy 取样。选择出行方式、批量操作、气泡和搜索结果从[根浮层](uni_modules/liquid-glass/components/glass-panels/glass-panels.uvue)显示，按触发控件的位置定位。
- 面板内用 `@panel` 在原背景上叠加与 `Roam.vue` 相同的半透明白色，再做玻璃取样。弹层用 `@scene` 保留打开前的画面。两种约定都由本页提供的 `paper` 背景支撑。
- [SwipeTouch](uni_modules/liquid-glass/utssdk/app-android/SwipeTouch.kt) 与[原版列表行](../scripts/uni/components/GlassSwipeListRow.vue)使用相同的触摸距离、反向阈值和回弹曲线。拖动时只更新滑轨位置、按压弹簧与滑动卡片的取样。操作按钮由同一个 [GlassButton](uni_modules/liquid-glass/components/glass-button/glass-button.uvue) 绘制。
- [MirrorPlane](uni_modules/liquid-glass/utssdk/app-android/MirrorPlane.kt) 录制当前窗口的低分辨率周边颜色。渲染器共用同一张带 mipmap 的纹理，静态玻璃分帧更新边缘。轮播的玻璃在移动时继续取样，结束后刷新周边。屏幕取样失败时保留原背景。
- [WavePass](uni_modules/liquid-glass/utssdk/app-android/WavePass.kt) 使用同步脚本从 App-Vue 的 `glass-wave-renderer.ts`、`glass-wave-model.ts` 和 `glass-sweep.ts` 提取的着色器、粒子和浅色调色板。取到旧页面后用独立浮窗遮住切页过程，取得新页面后从保存按钮中心展开波纹。系统关闭动画、取样失败、触摸中断时保留一次切页。着色器的 MIT 声明保留在 [WaveStyle.kt](uni_modules/liquid-glass/utssdk/app-android/WaveStyle.kt)。
- [MotionText](uni_modules/liquid-glass/utssdk/app-android/MotionText.kt) 把滚动文字做成带点分隔的重复纹理，滚动只更新偏移。计数器按数位计算方向和剩余距离。滑杆的 `roll-value` 复用同一个计数器。
- [ConfirmView](uni_modules/liquid-glass/utssdk/app-android/ConfirmView.kt) 分开处理按住、拖动、松手、取消、确认和复位。手指离开时达到 90% 行程，或达到 50% 且末段速度不低于每毫秒 0.6 个逻辑像素时确认。拖尾、收拢及勾号变化用原生帧时钟驱动。
- 操作菜单包含时间开关、顺序子菜单、关于和重置。通知支持堆叠、展开、单条滑走、收起和清空。分段标签支持按住拖动，松手选择最近的一项。测试页的 `LGRoam` 日志仅记录状态和输入长度。

## 目前的边界

- 对照范围是 `Roam.vue` 实际采用的 23 类组件与配置。Android 实现保留原生输入、轮播和日期宿主。字形、软键盘、圆角采样、弹簧与遮罩合成会受平台影响。保存波纹实现了此页的浅色中心扩散。其他方向、主题、任意插槽、全部键盘和无障碍接口仍需单独适配。状态检查不等于逐像素、逐帧一致。
- 玻璃的 `source` 应为独立、未拍平的原生背景。背景必须先于玻璃挂载，且不能包含玻璃自身。用 `live` 监听背景失效，内容更新时也可调用卡片的 `refresh()` 或修改 `revision`。静态背景与控件一起滚动、相对位置不变时复用同一份纹理。悬浮在独立滚动列表上的玻璃仍要更新取样。
- 原生视图持有独立的输出表面和纹理。渲染线程、EGL 上下文和着色器程序在同一进程的组件间共享，最后一个渲染器退出时释放 EGL 资源。GPU 初始化失败时保留半透明表面或普通轨道。此次没有强制模拟上下文丢失。
- 当前结果来自 Android 标准调试基座。没有进行云打包、生产签名或 iOS 验证。[早期四组件记录](ANDROID.md) 和 [Release APK 对照计划](../uni-app/VAPOR-PLAN.md) 单独保留。
