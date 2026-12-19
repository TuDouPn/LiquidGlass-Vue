# LiquidGlass · uni-app 实验版

本目录保留 Vue 3 的 H5 和 App-Vue 基线。默认打开 [漫游](src/pages/roam/index.vue)，[波形示例](src/pages/index/index.vue) 保留在 `/#/pages/index/index`。当前不支持小程序或 nvue。

Android 组件验证的主工程已移至 [uni-app x 蒸汽模式](../uni-app-x/README.md)。参阅[特效移植与四轮真机复测](../perf/results/uni-android-vapor-motion-20261219/README.md)、[漫游 23 类组件首次验证](../perf/results/uni-android-20261219/README.md)、[早期四组件真机记录](../uni-app-x/ANDROID.md)和[正式 APK 对照计划](VAPOR-PLAN.md)。

## 漫游

这是离线旅行计划示例。路线和里程为演示数据，计划只存储在当前 WebView 的 localStorage 中。右上角菜单可以切换游览顺序、隐藏时间或重置示例数据。

| 页面 | 试用方法 | 主要组件 |
| --- | --- | --- |
| 全局 | 切换目的地、查看总预算、打开右上角菜单和关于对话框 | GlassTabs、GlassCarousel、GlassCard、GlassCounter、GlassMenu、GlassDialog |
| 路线 | 搜索月亮湾、左滑景点打卡、切换出行方式 | GlassSearch、GlassBadge、GlassSwipeList、GlassToaster、GlassPopover、GlassButton |
| 行囊 | 添加物品、勾选或批量操作、滑动确认 | GlassInput、GlassCheckbox、GlassDropdownMenu、GlassSlideToConfirm |
| 计划 | 修改日期、人数、交通和预算，展开说明，保存后返回路线 | GlassDateReel、GlassButtonGroup、GlassSelect、GlassSlider、GlassSwitch、GlassAccordion、GlassActionButton |

[漫游视图](../scripts/uni/roam/Roam.vue) 通过 renderjs 在同一个视图层 Vue 树内组合组件。菜单部件、滑动高亮和弹层底层组件由对应的组合控件使用。此处验证的是整页使用场景，当前可在普通 uni-app 模板中通过 easycom 直接使用的独立组件仍为下文四个。

## 本地运行

在仓库根目录和 uni-app 目录分别安装视图层构建工具与示例项目依赖。两边的 Vue 版本不同，请保留两个锁文件。

```sh
npm ci
cd uni-app
npm ci
npm run dev:h5
```

在 `uni-app/` 下还可以运行以下命令。

| 命令 | 用途 |
| --- | --- |
| `npm run check:renderer` | 单独检查 uni-app 视图组件与渲染引擎的 TypeScript 类型 |
| `npm test` | 检查视图层类型，构建 H5 并使用本机 Chrome 进行触屏测试，截图保存在 `dist/demo.png` |
| `npm run build:h5` | 输出到 `dist/build/h5`，示例采用站点根路径和 hash 路由 |
| `npm run build:app` | 输出到 `dist/build/app`，用 HBuilderX 导入此目录运行到手机 |
| `npm run renderer` | 单独更新视图层脚本，修改 uni-app 视图层组件后需重新生成并刷新 |

真机调试前在 `uni-app/` 执行 `npm run renderer`，再将该目录导入 HBuilderX 并运行到 Android 标准基座。要隔离测试数据，可在仓库根目录执行 `node scripts/uni/roam/build.mjs --test`，左上角会显示「测试中」，期间不读写已保存的计划。执行 `node scripts/uni/roam/build.mjs` 即可恢复。

## 独立组件

```vue
<template>
  <glass-card :tint="0.35">
    <text>{{ level }}%</text>
    <glass-button label="切换" @click="active = !active" />
  </glass-card>
  <glass-switch v-model="active" label="启用" />
  <glass-slider v-model="level" label="振幅" :min="0" :max="100" :step="1" />
</template>

<script setup>
import { ref } from 'vue'
const active = ref(false)
const level = ref(68)
</script>
```

- `glass-card` 支持默认插槽、`tint`、`blur`、`live`。动态背景需要连续采样时开启 `live`。
- `glass-button` 支持 `label`、默认插槽、`disabled`、`tint`、`live` 和 `click`。使用插槽时仍应提供用于无障碍朗读的 `label`。
- `glass-switch` 和 `glass-slider` 支持 `v-model`、`change`、`label`、`disabled`、`size` 和 `color`。滑块额外支持 `min`、`max`、`step`、`show-value`。拖动期间滑块自身的数字与玻璃同步，结束时向页面提交数值。

## 独立的移动端渲染器

[移动端组件源码](../scripts/uni/components) 和 [渲染引擎](../scripts/uni/components/upstream) 供 easycom、漫游以及测试场景使用。构建入口由 [导入检查](../scripts/uni/boundary.mjs) 限制，正常构建不会导入仓库根目录的 Web 源码。Web 与移动端各自维护，修复需要按平台分别移植。视图层继续用根目录锁定的 Vue 版本和构建工具，保留 [上游许可](../LICENSE.upstream)。

- 默认保留 WebGL2 折射。视图层收到隐藏或暂停事件后，两套玻璃渲染器都暂停提交帧。恢复后继续处理未完成任务。磨砂折射保留 32 个采样点，在初始化时一次计算采样偏移和权重。
- `GlassBadge` 默认每次文字变化滚动一轮。需要持续滚动时传 `motion="loop"`，静止时传 `motion="still"`。滑动确认的提示和扫光改为一次，等待异步确认期间才显示旋转图标。
- `GlassCarousel` 对满足条件的横向整页轮播缓存图片纹理。使用 `slide-size="100%"`，关闭渐隐、循环和弯曲效果。含视频、画布、嵌套玻璃或面积过大的内容继续走原取样路径。外部直接更新视觉内容且没有触发 DOM 变化时，请传 `:cache-slides="false"`。

## 实现与验证范围

[构建脚本](../scripts/uni/build.mjs) 将独立移动端组件、Vue 运行时和样式打包到 `src/static/liquidglass/`。每个页面的 WebView 通过 [glass-surface](src/components/glass-surface/glass-surface.vue) 加载一次脚本，使用 renderjs 对接属性和事件。移植时要同时保留该共享组件和生成的静态文件。

折射只能采样当前 WebView 内引擎可识别的 DOM 内容。原生地图、原生视频覆盖层、其他 WebView 的画面不在采样范围内。浏览器缺少 WebGL2 时使用组件的 CSS 后备样式。

H5 自动测试检查四个画布、按钮与开关联动、滑块触摸提交，以及禁用 WebGL2 后的基本交互。App 编译产物需要在 Android 与 iOS 真机上继续验证首次加载、拖动、页面反复进出、前后台切换及连续动画时的性能。

## Android 性能对照

[多组件交互与轮播复测](INTERACTION.md) 对照了单组件、同页联动和漫游整页的表现，并分别记录连续拖动、稀疏输入和切页时的卡顿。[上一轮渲染器开销](POWER.md) 包含 12 秒待机窗口、WebView 进程 CPU 时间、纹理上传与实际呈现帧率。

[共享画布与帧调度真机对照](STAGE.md) 记录本轮独立组件、同页联动、漫游和轮播测试，以及单独统计的布局读取与画布复制次数。[上一轮安卓真机复测](SMOOTHNESS.md) 对照 23 个组件独立使用、同页联动、漫游整页和轮播左右切换，包含触屏画质取舍和仍有卡顿的场景。[第一轮 120 Hz 窗口呈现实测](PRESENTATION.md) 记录此前的共享渲染重构。[早期性能报告](PERFORMANCE.md) 分开记录组件独立使用、同页联动和漫游切页的数据。测试页面通过 renderjs 加载同一份 Vue 组件库，使用标准基座，无需云打包。测试构建不会读取或保存漫游行程。

在 Android 标准基座上测量实际呈现时，先在 PowerShell 里设置 `$env:ANDROID_SERIAL` 为 `adb devices` 显示的目标设备序列号。设备需要支持读取 HBuilder 窗口的 SurfaceFlinger 帧时间。设置后，脚本会同时报告屏幕呈现和 WebView 回调。未设置时仅记录 WebView 回调。若手机系统不开放该数据，脚本会报错。请勿把两种计数混用。

在同一视图层 Vue 树内组合时，触屏设备上的开关、滑块和复选框会自动尝试共享 WebGL2 输出。跨独立 easycom 挂载点、裁剪或布局不兼容时，组件继续使用各自的画布。帧调度与背景测量复用在渲染器内部生效，无需引入漫游应用。

若一个面板已经包含了玻璃需要看到的背景，可在其视图层容器上标记 `data-glass-plane` 以缩小取样范围。如果玻璃需要折射面板外的内容，请保留默认的取样范围。对于保留 DOM 且仅用透明度隐藏的标签页，请在视图层面板上设置 `role="tabpanel"` 或 `data-glass-panel`，并在隐藏时设置 `inert`、`hidden` 或 `aria-hidden="true"`。显示时移除对应隐藏标记。只把透明度设为零时，浏览器仍会报告元素在视口内。

从仓库根目录运行下面的 PowerShell 命令。在 HBuilderX 中打开 `uni-app` 并运行到已授权的 Android 标准基座。每次更换构建后等设备同步完成，测试期间保持解锁并让应用停留在前台。

```powershell
node scripts/uni/roam/build.mjs --bench --ref=1a88485
# 等基座启动并显示 Tabs 测试页后执行
$appPid = (adb shell pidof io.dcloud.HBuilder).Trim()
$port = (adb forward tcp:0 "localabstract:webview_devtools_remote_$appPid").Trim()
$before = Join-Path $env:TEMP "glass-before-$port.jsonl"
$after = Join-Path $env:TEMP "glass-after-$port.jsonl"
node scripts/uni/perf/run.mjs $port $before 3
node scripts/uni/roam/build.mjs --bench
# 等新版本同步并显示 Tabs 测试页后执行
node scripts/uni/perf/run.mjs $port $after 3
node scripts/uni/perf/report.mjs $before $after
adb forward --remove "tcp:$port"
node scripts/uni/roam/build.mjs
```

如需单独统计布局读取和画布复制，在 PowerShell 设置 `$env:GLASS_PROFILE = '1'` 后用新的输出文件运行 `run.mjs` 和 `roam.mjs`。对应的 JSONL 字段为 `rects`、`styles`、`copies` 和 `direct`。结束后执行 `Remove-Item Env:GLASS_PROFILE`。这些探针本身会增加耗时，请将它们与帧率测试分开。

新版构建也可用 `node scripts/uni/perf/verify.mjs` 验证共享画布位置、裁剪回退、实例化绘制和同帧复用、滑块填充、徽标文字滚动、手风琴背景取样、菜单画布、渐变方向和连续切页后的动画清理。需先安装 uni-app 依赖和桌面 Chrome。

如果应用进程重启，需要为新的进程重新转发端口。脚本会向 JSONL 文件追加数据。只复测部分场景时，在轮数后追加名称，例如 `Tabs Switch Linked Roam`。使用 `--bench --ref` 时，从指定提交读取 `scripts/uni/components`，拆分前的提交则从对应 Git 对象读取历史 `src/components`，测试场景、依赖、旧版 WebView 的 `inert` 兼容处理保持一致。

### 单测轮播切换

在上面的两个构建上分别用 `carousel.mjs` 替换 `run.mjs`，使用独立的输出文件。每轮在单独的 GlassCarousel 和漫游两种页面上各按一次下一张、左滑一次、按一次上一张、右滑一次。不要同时手动触摸手机。回到普通版前用相同的报告脚本对照两份数据。

```powershell
# 基线同步后
node scripts/uni/perf/carousel.mjs $port "$before.carousel" 3
# 工作区版本同步后
node scripts/uni/perf/carousel.mjs $port "$after.carousel" 3
node scripts/uni/perf/report.mjs "$before.carousel" "$after.carousel"
```

默认滑动测试会等待每次 USB 指令返回，设备越忙，完成同样手势所需的时间可能越长。固定指令时间表的测试命令见下文。详见 [Android 轮播复测](POWER.md#漫游轮播)。

在 Android 上还可以分别检查连续滑动和箭头跳帧。连续滑动由系统发送 550 ms 的滑动指令，会实际触摸指定手机屏幕。需要设置 `ANDROID_SERIAL`，并使 HBuilder 标准基座在前台竖屏全屏显示测试页。不要在测试中途操作设备。两种输入各用独立文件，避免把不同采样率的拖动混在一起。

```powershell
$env:GLASS_ANDROID_SWIPE = '1'
try { node scripts/uni/perf/carousel.mjs $port "$after.native" 3 Roam }
finally { Remove-Item Env:GLASS_ANDROID_SWIPE }
# 左右箭头交替 12 次。另存按下后 680 ms 内的位移、滚动位置、动画时钟和播放标记
$env:GLASS_ARROW_TRACE = '1'
try { node scripts/uni/perf/carousel.mjs $port "$after.arrows" 1 Roam }
finally { Remove-Item Env:GLASS_ARROW_TRACE }
```

`jumpBack` 标记相邻两次位移从超过总行程的 90% 跳回不足 30% 的情况。此类样本计入帧率统计。发生跳回时按最后一次接近终点计算到位时间，可结合 `path` 检查。动画开始前的画面和中途反向切换还由 `uni-app/test.mjs` 验证。

### 在漫游整页中逐项操作

`roam.mjs` 复用完整的漫游页面。它会在每项测量前重新挂载，切到目标标签，把控件滚进视口，再通过 USB 发出触摸指令。测试不写入本地行程。与单组件脚本使用不同的输出文件。

```powershell
# --bench 同步后，在恢复普通版之前执行
node scripts/uni/perf/run.mjs $port "$after.single" 1
node scripts/uni/perf/roam.mjs $port "$after.roam" 1
node scripts/uni/perf/report.mjs "$after.single" "$after.roam"
# 只测漫游轮播的正反向位移
node scripts/uni/perf/carousel.mjs $port "$after.track" 2 Roam
# 等入场动画结束后观察空闲绘制和上传
node scripts/uni/perf/idle.mjs $port "$after.idle"
# 静置 12 秒，对比路线、行囊、计划、静态网格、混合页和连续点击
node scripts/uni/perf/energy.mjs $port "$after.energy" 12
# 也可指定要静置的单组件
node scripts/uni/perf/energy.mjs $port "$after.components" 12 Switch Slider Carousel
# 固定拖动指令的时间表，额外记录上传的画布像素数
$env:GLASS_PACED = '1'
node scripts/uni/perf/carousel.mjs $port "$after.paced" 2 Roam
Remove-Item Env:GLASS_PACED
```

将上面命令中的 `$after` 换成 `$before`，在基线构建下生成另一组记录，再按场景对照。

```powershell
node scripts/uni/perf/report.mjs "$before.energy" "$after.energy"
node scripts/uni/perf/report.mjs "$before.paced" "$after.paced"
```

恢复普通版后，要在不重挂载的情况下检查连续切换，请回到「路线」顶部并保留或重新建立调试端口转发。运行 `node scripts/uni/perf/tabs.mjs $port "$after.tabs.json"`。脚本只会点按顶部三个标签，各三次，最后回到路线。输出文件须为新文件。结束后移除对应端口转发。

CPU 读数来自 WebView 渲染进程，绘制与上传按调用次数统计，均不能直接换算成手机功耗。两份文件的先后顺序对应报告里箭头的左右两列。轮播脚本使用图片在视口内的实际坐标，兼顾原生滚动和轨道变换。两版对照时，分别在两次构建中测量并使用不同文件名。
