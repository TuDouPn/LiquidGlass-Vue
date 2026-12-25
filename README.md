# LiquidGlass-Vue

**简体中文** · [English](README.en.md)

为 Vue 3 打造的液态玻璃组件库。把卡片放在照片上、拖动滑杆或切换标签，就能看到背景在玻璃边缘弯折，高光随交互移动。

[在线体验](https://www.liquidglass-vue.cn/) · [快速开始](#快速开始) · [组件一览](#组件一览) · [玻璃实验室](https://www.liquidglass-vue.cn/playground) · [更新日志](https://www.liquidglass-vue.cn/guide/changelog) · [npm](https://www.npmjs.com/package/@thegw/liquidglass-vue)

[![LiquidGlass-Vue 官网首页，云谷背景上的液态玻璃面板、透明度滑杆和五个风景选项](docs/assets/home-zh-CN.jpg)](https://www.liquidglass-vue.cn/)

点击截图打开官网。试试从「沙丘」切到「极光」，观察卡片和内部的材质选择条如何一起变色。[查看首页源码](src/site/HeroScene.vue) · [观看演示视频](docs/assets/LiquidGlass-Vue-Macro-Square-SFX.mp4)

## 快速开始

需要 Vue 3.5 及以上版本（`^3.5.0`）。包内包含样式和 TypeScript 类型声明。

```sh
npm install @thegw/liquidglass-vue
```

在应用入口（如 `src/main.ts`）引入一次样式。

```ts
import '@thegw/liquidglass-vue/style.css'
```

将下面的示例放进 `App.vue`。把透明度拖到 100%，卡片底色和模糊会消失，边缘仍能折射背景中的色带。

```vue
<script setup lang="ts">
import { computed, ref } from 'vue'
import { GlassCard, GlassSlider } from '@thegw/liquidglass-vue'

const transparency = ref(50)
const tint = computed(() => 1 - transparency.value / 100)
</script>

<template>
  <div class="scene">
    <GlassCard class="panel" surface="liquid" :tint="tint" :blur="3 * tint">
      <GlassSlider v-model="transparency" label="透明度 (%)" :max="100" />
    </GlassCard>
  </div>
</template>

<style scoped>
.scene {
  display: grid;
  place-items: center;
  min-height: 20rem;
  background: linear-gradient(120deg, #81d8ff 36%, #a596ff 36% 58%, #ffbf91 58%);
}
.panel {
  box-sizing: border-box;
  width: min(90%, 22rem);
  padding: 1.5rem;
}
</style>
```

## 选择玻璃材质

| `surface` | 视觉效果 | 适合的场景 |
| --- | --- | --- |
| `liquid`（默认） | 透出背景细节，边缘有明显折射 | 照片上的卡片、导航栏 |
| `frosted` | 柔化背景，突出文字和图标 | 菜单、分段选择器 |
| `hybrid` | 在磨砂基础上增强边缘高光 | 按钮、可拖动的控件 |

用 `<GlassSurfaceProvider surface="hybrid">` 包裹一组组件即可统一材质。组件上显式设置的 `surface` 优先于最近的 Provider。官网组件示例默认展示混合材质。[GlassCard](https://www.liquidglass-vue.cn/components/card#api) 还支持 `clear` 透明材质。

- **调透明度**时，液态卡片用 `tint` 控制底色、`blur` 控制模糊。磨砂卡片用 `tintAmount` 调整磨砂强度。可在[玻璃实验室](https://www.liquidglass-vue.cn/playground)选择本地图片对比效果。
- **背景持续变化**时，给需要跟随背景的每层玻璃分别开启 `live`。从 [v0.9.0](https://github.com/TuDouPn/LiquidGlass-Vue/releases/tag/v0.9.0) 起，卡片里的磨砂或混合 [GlassTabs](https://www.liquidglass-vue.cn/components/tabs#api) 也支持实时采样。静态背景保持默认关闭即可。

## 组件一览

[组件目录](https://www.liquidglass-vue.cn/components)收录 26 组组件和扫幕转场。点击名称查看交互示例、Vue 代码和 API。

| 场景 | 组件与工具 |
| --- | --- |
| 按钮与操作 | [GlassButton](https://www.liquidglass-vue.cn/components/button) · [GlassActionButton](https://www.liquidglass-vue.cn/components/action-button) · [GlassButtonGroup](https://www.liquidglass-vue.cn/components/button-group) · [GlassSlideToConfirm](https://www.liquidglass-vue.cn/components/slide-to-confirm) · [GlassSwipeList](https://www.liquidglass-vue.cn/components/swipe-list) |
| 导航与菜单 | [GlassTabBar](https://www.liquidglass-vue.cn/components/tab-bar) · [GlassTabs](https://www.liquidglass-vue.cn/components/tabs) · [GlassDropdownMenu](https://www.liquidglass-vue.cn/components/dropdown-menu) · [GlassMenu](https://www.liquidglass-vue.cn/components/menu) |
| 内容展示 | [GlassCard](https://www.liquidglass-vue.cn/components/card) · [GlassCarousel](https://www.liquidglass-vue.cn/components/carousel) · [GlassBadge](https://www.liquidglass-vue.cn/components/badge) · [GlassPopover](https://www.liquidglass-vue.cn/components/popover) · [GlassAccordion](https://www.liquidglass-vue.cn/components/accordion) |
| 输入与选择 | [GlassInput](https://www.liquidglass-vue.cn/components/input) · [GlassSearch](https://www.liquidglass-vue.cn/components/search) · [GlassSelect](https://www.liquidglass-vue.cn/components/select) · [GlassDateReel](https://www.liquidglass-vue.cn/components/date-reel) |
| 数值与状态 | [GlassSlider](https://www.liquidglass-vue.cn/components/slider) · [GlassSwitch](https://www.liquidglass-vue.cn/components/switch) · [GlassCheckbox](https://www.liquidglass-vue.cn/components/checkbox) · [GlassRadioGroup 与 GlassRadio](https://www.liquidglass-vue.cn/components/radio) |
| 弹层与反馈 | [GlassSheet](https://www.liquidglass-vue.cn/components/sheet) · [GlassDialog](https://www.liquidglass-vue.cn/components/dialog) · [GlassToaster 与 toast()](https://www.liquidglass-vue.cn/components/toast) · [GlassThinkingOrbs](https://www.liquidglass-vue.cn/components/thinking-orbs) |
| 页面转场 | [sweepPage() 与 sweepFrom()](https://www.liquidglass-vue.cn/components/sweep) |

[完整导出与类型](src/components/index.ts) · [示例源码](src/site/examples/) · [AI 接入指南](https://www.liquidglass-vue.cn/guide/ai) · [面向工具的文档索引](https://www.liquidglass-vue.cn/llms.txt)

### 组合示例

- [可拖动的导航栏](src/site/examples/tab-bar.vue)支持图文、纯图标和纯文字。按住标签左右拖动，松手后再切换页面。
- [底部抽屉](src/site/examples/sheet.vue)用 `v-model:snap` 控制高度，`#footer` 固定底部操作。[通知中心](src/site/examples/sheet-variants.vue)将抽屉与滑动列表组合，支持五种退场动画。
- [单选表单](src/site/examples/radio.vue)用 `v-model` 绑定选中值，设为 `null` 即可清空。可传入 `options`，也可在[默认插槽](src/site/examples/radio-variants.vue)中使用 `GlassRadio`。

## 渲染与性能

玻璃折射依赖 WebGL2。不可用时，`GlassCard` 使用 CSS 磨砂样式。滑杆、开关、单选框和复选框在等待玻璃绘制时仍可操作。扫幕转场依赖 View Transition API，若 `sweepPage()` 返回 `false`，请自行执行一次页面更新。

v0.9.0 优化了着色器加载和滚动时的背景采样。可在[交互测试页](https://www.liquidglass-vue.cn/perf)查看测试场景，或查阅[冷启动对照](perf/results/cold-start-20261225/README.md)和[运行时对照](perf/results/runtime-20261225/README.md)。报告列出了设备、浏览器、各轮数据和测量限制。

<details>
<summary>自定义动画玻璃体（实验性 API）</summary>

在 `onMounted` 中调用 `getGlassEngine()`，通过 `engine.add(view)` 注册 `GlassView`，在 `onUnmounted` 中调用 `engine.remove(view)`。服务端或 WebGL2 不可用时，引擎返回 `null`。请保留静态样式，并在 `view.lost()` 中恢复它。

连续动画在 `step(dt, reducedMotion)` 中更新，离屏或用户要求减少动态效果时返回 `false`。使用外部时钟时，设置 `view.repaint = true` 后调用 `engine.wake()`。[查看自定义玻璃体示例](src/site/HeroGlass.vue)

</details>

## 本地开发与贡献

使用 Node.js 22.12 或更高版本，在仓库根目录启动中英文文档站。

```sh
npm ci
npm run dev
```

| 命令 | 用途 |
| --- | --- |
| `npm run check` | 检查 Vue 和 TypeScript 类型 |
| `npm run build` | 检查类型，构建文档站和组件库，验证静态资源 |
| `npm run build:lib` | 生成组件库的 JavaScript、CSS 和类型声明 |
| `npm run preview` | 预览构建后的文档站 |
| `node perf/kit/check-glass.mjs` | 验证玻璃渲染与交互行为 |

[组件源码](src/components/) · [渲染引擎](src/components/upstream/) · [文档站](src/site/) · [性能测试指南](perf/README.md) · [发版手册](RELEASE.md)

欢迎提交 Pull Request。遇到渲染或交互问题时，请在 [Issues](https://github.com/TuDouPn/LiquidGlass-Vue/issues) 中提供组件名、浏览器版本和复现步骤。感谢[十万](https://github.com/zhl2360074342)贡献单选框。

## 上游与许可

LiquidGlass-Vue 是 Bilal Abdullah Gürşen 的 [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass) 的 Vue 3 移植版，基于[上游提交 `476bd84`](https://github.com/bilalgursen/liquid-glass/commit/476bd84cf60d344ce76c76625bfde2ece43bfe4b)。本项目采用 [MIT 许可](LICENSE)，源码和安装包保留[上游许可与版权声明](LICENSE.upstream)。
