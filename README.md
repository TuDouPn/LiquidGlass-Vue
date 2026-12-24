# LiquidGlass-Vue

**简体中文** · [English](README.en.md)

本分支正在规划 [uni-app x 蒸汽模式封装方案](uni-app-x/README.md)，先验证 Android 真机性能。下方安装说明适用于 Vue 版。

[![观看 LiquidGlass-Vue 演示视频](docs/assets/readme-preview.png)](docs/assets/LiquidGlass-Vue-Macro-Square-SFX.mp4)

为 Vue 3 打造的液态玻璃组件库。玻璃表面会实时折射背后的颜色和图案，边缘带有高光和轻微色散。项目包含 26 个组件、扫幕转场，以及带交互演示、源码和 API 说明的中英文文档站。

[观看视频](docs/assets/LiquidGlass-Vue-Macro-Square-SFX.mp4) · [在线体验](https://www.liquidglass-vue.cn/) · [本地预览](#本地预览) · [安装到项目](#安装到项目) · [组件一览](#组件一览) · [参与贡献](#参与贡献)

## 本地预览

下载或克隆本仓库，使用 Node.js 22.12 或更高版本。在仓库根目录安装依赖并启动文档站。

```sh
npm ci
npm run dev
```

打开终端显示的地址，进入「组件」查看交互预览。每个组件页面都可以切换到「代码」，查看对应的 Vue 写法。想对比光学效果，可以从 [GlassCard 的移动背景示例](src/site/examples/card.vue) 和 [GlassSlider 的参数调节示例](src/site/examples/slider-variants.vue) 开始。

## 安装到项目

组件库适用于 Vue 3.5 项目，内置样式和 TypeScript 类型声明。在 Vue 项目目录安装 npm 包。

```sh
npm install @thegw/liquidglass-vue
```

在应用入口（例如 `src/main.ts`）引入一次组件样式。

```ts
import '@thegw/liquidglass-vue/style.css'
```

在 Vue 单文件组件中按需导入。下面的示例把卡片和按钮放在彩色背景上，点击按钮可以观察按压反馈。

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { GlassButton, GlassCard } from '@thegw/liquidglass-vue'

const count = ref(0)
</script>

<template>
  <div class="scene">
    <GlassCard class="card">
      <p aria-live="polite">已点击 {{ count }} 次</p>
      <GlassButton @click="count++">点一下</GlassButton>
    </GlassCard>
  </div>
</template>

<style scoped>
.scene {
  display: grid;
  place-items: center;
  min-height: 18rem;
  background: linear-gradient(120deg, #95c9ff 30%, #f2ace2 50%, #ffe29d 70%);
}

.card {
  padding: 1.5rem;
}
</style>
```

## 组件一览

| 分类 | 组件 |
| --- | --- |
| 操作 | `GlassButton`、`GlassActionButton`、`GlassButtonGroup`、[GlassTabBar](src/site/examples/tab-bar.vue)、`GlassTabs`、`GlassSlideToConfirm`、`GlassSwipeList`、`GlassDropdownMenu`、`GlassMenu` |
| 展示 | `GlassCard`、`GlassCarousel`、`GlassBadge`、`GlassPopover`、`GlassAccordion` |
| 表单 | `GlassInput`、`GlassSearch`、`GlassSelect`、`GlassSlider`、`GlassSwitch`、`GlassCheckbox`、[GlassRadioGroup](src/site/examples/radio.vue)、`GlassRadio`、`GlassDateReel` |
| 反馈 | `GlassThinkingOrbs`、[GlassSheet](src/site/examples/sheet.vue)、`GlassDialog`、`GlassToaster` 与 `toast()` |
| 页面转场 | `sweepPage()` 与 `sweepFrom()` |

查看 [交互示例源码](src/site/examples/) 或 [完整导出清单](src/components/index.ts)。

[GlassRadioGroup](src/site/examples/radio.vue) 用 `v-model` 绑定选中值，设为 `null` 即可清空。通过 `options` 传入选项，或在[默认插槽](src/site/examples/radio-variants.vue)中使用 `GlassRadio`。设置 `name` 后，表单只提交当前选中项。感谢[十万](https://github.com/zhl2360074342)贡献单选框。

[GlassTabBar](src/site/examples/tab-bar.vue) 支持 `mode="both"`（默认图文）、`mode="icon"`（仅图标）和 `mode="text"`（仅文字）。默认向下滚动时图文收为图标，单独指定的图标或文字模式保持不变。可用 `:mode="{ expanded: 'both', collapsed: 'text' }"` 分别指定展开和收起时的显示方式。每项都要提供 `label`，缺少图标时自动显示文字。按住标签左右拖动，在导航栏外松手也会选中高亮项。拖回当前标签再松手可保留原页面。

[GlassSheet](src/site/examples/sheet.vue) 用 `v-model` 控制开关，用 `v-model:snap` 读写高度比例。设置 `:snap-points="[0.3, 0.6, 0.9]"` 并将 `snap` 初始化为 `0.6`，抽屉就会从视口高度的 60% 开始。点击或拖动顶部把手切换高度。默认插槽的内容在每档都能独立滚动，`#footer` 放固定操作。

`showClose` 默认为 `true`。设置 `:show-close="false"` 可隐藏右上角的关闭按钮。默认仍可点击遮罩、下拉把手或按 Esc 关闭。如果还设置了 `:dismissible="false"`，请在内容区或底栏提供关闭操作。

在[音乐通知示例](src/site/examples/sheet-variants.vue)中，先在抽屉外选择通知退场动画、调节开合速度和玻璃透明度，再点「查看通知」。左滑一条通知可切换已读状态或删除。用 `:tint="(100 - transparency) / 100"` 把百分比换算为色罩强度，内容和模糊半径保持不变。抽屉默认在移动时复用背景，视频等动态背景可开启 `live`。

[GlassSwipeList](src/site/examples/swipe-list-variants.vue) 的 `exitAnimation` 支持 `particles`（默认，光感粒子）、`slide`（惯性滑出）、`scale`（缩放淡出）、`fold`（折叠收起）和 `liquid`（液态溶解）。例如 `<GlassSwipeList :items="items" exit-animation="liquid" />`。从 `items` 移除一项时整行退场，后面的行平滑补位。保留每项的稳定 `id`，清空时传入空数组并保持列表挂载。系统开启「减少动态效果」时立即移除。

在[玻璃实验室](https://www.liquidglass-vue.cn/playground)选择材质预设，调整折射、色散和磨砂等参数，拖动玻璃观察效果。也可以用本地图片作为背景，图片仅在浏览器内处理。

设置 `focusableWhenDisabled` 后，禁用的 `GlassActionButton` 仍能用 Tab 聚焦。禁用、等待和成功状态都会阻止重复提交。

可从 `@thegw/liquidglass-vue` 直接导入类型 `GlassActionSweep`、`GlassButtonGroupSize`、`GlassSearchItem` 和 `GlassSearchLayer`。

### 玻璃材质

组件库默认使用液态玻璃 `liquid`，包括卡片和底部导航栏。官网组件文档里的材质切换示例默认展示混合玻璃 `hybrid`。要在项目中使用同样的效果，可以给单个组件设置 `surface="hybrid"`，也可以用 `GlassSurfaceProvider` 统一设置。组件自己的 `surface` 优先于最近的 Provider。

通过 `GlassSurfaceProvider` 为 `GlassAccordion`、`GlassCarousel`、`GlassSheet`、`GlassSwipeList`、`GlassThinkingOrbs` 和 `GlassToaster` 设置材质。选择器和菜单的 `surface` 控制触发器，展开的面板保留独立的玻璃参数。需要用 `tint`、`blur` 或 `optics` 调节液态玻璃时，在混合材质范围内显式指定 `surface="liquid"`。

下面的按钮继承混合材质，卡片单独使用磨砂材质。混合卡片在深色背景上切换为液态。带有 `bg-*` 类的按钮组保留自定义底色。

```vue
<script setup lang="ts">
import { GlassButton, GlassCard, GlassSurfaceProvider } from '@thegw/liquidglass-vue'
</script>

<template>
  <GlassSurfaceProvider surface="hybrid">
    <GlassCard surface="frosted" :tint-amount="0.6">
      <GlassButton>Save</GlassButton>
    </GlassCard>
  </GlassSurfaceProvider>
</template>
```

磨砂和透明卡片默认适应背景，传入 `:adaptive="false"` 可以关闭。用 `tintAmount`（0 到 1，或 `clear`、`default`、`tinted`）调整磨砂强度。`hybrid` 的高光跟随指针。[底部导航栏](src/site/examples/tab-bar.vue) 可用 `optics` 调节玻璃参数，可选 `lens="liquid"` 或 `lens="frosted"`。[选择器](src/site/examples/select.vue) 用 `search` 设置搜索提示，选项的 `group` 指定分组，`empty` 设置无结果提示。

## 渲染与兼容性

- **背景折射**依赖 WebGL2。以 `GlassCard` 为例，浏览器无法使用 WebGL2 时会显示 CSS 磨砂样式。透过玻璃观察图案、文字或色块时，折射更容易看见。
- **动态背景**可以通过 `GlassCard` 的 `live` 属性持续采样，例如卡片后方有滚动色带时。静态背景可使用默认设置。
- **扫幕转场**依赖浏览器的 View Transition API。`sweepPage()` 返回 `false` 时，可直接执行原本的页面更新逻辑。[扫幕示例](src/site/examples/sweep.vue)

### 自定义动画玻璃体（实验性 API）

从包入口导入 `getGlassEngine`、`GlassEngine` 和 `GlassView`，让自定义玻璃体与同一份库中的组件共享渲染引擎。此接口可能在后续版本中调整。

```ts
import { getGlassEngine, type GlassEngine, type GlassView } from '@thegw/liquidglass-vue'

// 在 onMounted 中调用，在 onUnmounted 中调用返回的清理函数。
function attachGlass(view: GlassView) {
  const engine: GlassEngine | null = getGlassEngine()
  if (!engine) return
  engine.add(view)
  return () => engine.remove(view)
}
```

服务端或 WebGL2 不可用时，`getGlassEngine()` 返回 `null`。请保留静态回退，并在 `view.lost()` 中恢复它。连续动画可在 `step(dt, reducedMotion)` 中更新几何参数并返回 `true`，离屏或减少动态效果时返回 `false`。若由外部时钟更新，设置 `view.repaint = true` 后调用 `engine.wake()`。详见[自定义玻璃体示例](src/site/HeroGlass.vue)。

## 开发与构建

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 启动文档站开发服务器 |
| `npm run check` | 检查 Vue 和 TypeScript 类型 |
| `npm run build` | 检查类型并构建文档站与组件库 |
| `npm run build:lib` | 生成组件库的 JavaScript、CSS 和类型声明 |
| `npm run preview` | 预览已构建的文档站 |

组件源码在 [`src/components/`](src/components/)，玻璃渲染和动效代码在 [`src/components/upstream/`](src/components/upstream/)，文档站和示例在 [`src/site/`](src/site/)。文档站产物输出到 `dist/`，组件库产物输出到 `dist-lib/`。

需要测试源码中的改动时，在仓库根目录运行 `npm run build:lib` 和 `npm pack`，再用 `npm install ./thegw-liquidglass-vue-0.8.0.tgz` 安装到 Vue 项目。文件名以 `npm pack` 的实际输出为准。[发版手册](https://github.com/TuDouPn/LiquidGlass-Vue/blob/main/RELEASE.md)

## 参与贡献

欢迎通过 GitHub Issues 报告问题或讨论功能，也欢迎提交 Pull Request。报告渲染或交互问题时，请附上组件名称、浏览器版本和复现步骤。修改组件后可以在文档站对应的示例中验证，并在提交前运行 `npm run check`。

## 上游与许可

LiquidGlass-Vue 是 Bilal Abdullah Gürşen 的 Liquid Glass UI 的 Vue 3 移植版，基于上游提交 `476bd84`。[上游仓库](https://github.com/bilalgursen/liquid-glass) · [移植基线](https://github.com/bilalgursen/liquid-glass/commit/476bd84cf60d344ce76c76625bfde2ece43bfe4b)

本项目采用 MIT 许可，并随源码和安装包保留上游的版权声明与许可。[项目许可](LICENSE) · [上游许可](LICENSE.upstream)
