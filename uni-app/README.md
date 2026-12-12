# LiquidGlass · uni-app 实验版

目标为 Vue 3 的 H5 和 App-Vue。默认打开 [漫游](src/pages/roam/index.vue)，原来的 [波形示例](src/pages/index/index.vue) 保留在 `/#/pages/index/index`。当前不支持小程序、nvue 或 uni-app x。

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

在仓库根目录准备原组件库和示例项目各自的依赖。两边的 Vue 版本不同，请保留两个锁文件。

```sh
npm ci
cd uni-app
npm ci
npm run dev:h5
```

在 `uni-app/` 下还可以运行以下命令。

| 命令 | 用途 |
| --- | --- |
| `npm test` | 构建 H5 并使用本机 Chrome 进行触屏测试，截图保存在 `dist/demo.png` |
| `npm run build:h5` | 输出到 `dist/build/h5`，示例采用站点根路径和 hash 路由 |
| `npm run build:app` | 输出到 `dist/build/app`，用 HBuilderX 导入此目录运行到手机 |
| `npm run renderer` | 单独更新视图层脚本，修改原 Vue 组件后需重新生成并刷新 |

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

## 实现与验证范围

[构建脚本](../scripts/uni/build.mjs) 将原组件、Vue 运行时和样式打包到 `src/static/liquidglass/`。每个页面的 WebView 通过 [glass-surface](src/components/glass-surface/glass-surface.vue) 加载一次脚本，使用 renderjs 对接属性和事件。移植时要同时保留该共享组件和生成的静态文件。

折射只能采样当前 WebView 内引擎可识别的 DOM 内容。原生地图、原生视频覆盖层、其他 WebView 的画面不在采样范围内。浏览器缺少 WebGL2 时使用组件的 CSS 后备样式。

H5 自动测试检查四个画布、按钮与开关联动、滑块触摸提交，以及禁用 WebGL2 后的基本交互。App 编译产物需要在 Android 与 iOS 真机上继续验证首次加载、拖动、页面反复进出、前后台切换及连续动画时的性能。
