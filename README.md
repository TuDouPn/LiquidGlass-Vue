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

用 `<GlassSurfaceProvider surface="hybrid">` 包裹一组组件即可统一材质。组件上显式设置的 `surface` 优先于最近的 Provider。官网首页和常规组件示例默认展示混合材质，[GlassCard](https://www.liquidglass-vue.cn/components/card#api) 示例默认展示磨砂材质。卡片还支持 `clear` 透明材质。

- **调透明度**时，液态卡片用 `tint` 控制底色、`blur` 控制模糊。磨砂卡片用 `tintAmount` 调整磨砂强度。可在[玻璃实验室](https://www.liquidglass-vue.cn/playground)选择本地图片对比效果。
- **背景持续变化**时，给需要跟随背景的每层玻璃分别开启 `live`。从 [v0.9.0](https://github.com/TuDouPn/LiquidGlass-Vue/releases/tag/v0.9.0) 起，卡片里的磨砂或混合 [GlassTabs](https://www.liquidglass-vue.cn/components/tabs#api) 也支持实时采样。静态背景保持默认关闭即可。

### 深色面板（v0.10.0）

在深色背景上，`hybrid` 和 `frosted` 面板的默认色罩为 `#333333`，强度为 70%。组件库的默认材质仍为 `liquid`，深色面板沿用黑色底色。浅色面板保持原样。

- `GlassMenu`、`GlassDropdownMenu`、`GlassPopover` 和 `GlassSelect` 可单独设置 `surface`，子菜单跟随主菜单。在混合材质的页面里给 [GlassSelect](src/site/examples/select.vue) 设置 `surface="liquid"`，可保留该选择框的黑色面板。
- `GlassDialog`、`GlassToaster` 和 `GlassAccordion` 读取最近的 `GlassSurfaceProvider`。用 `tint` 调节强度。在深色背景上，`hybrid` 和 `frosted` 面板优先使用 `optics.dark.tint`，设为 `0` 可取消色罩。`liquid` 仍按色罩颜色的明暗选择光学参数。[轻提示示例](src/site/examples/toast.vue)
- 用 `optics.dark.tintColor` 指定深色底色。显式设置的 `optics.tintColor` 和宿主元素继承的 `--glass-tint` 优先。如果 WebGL2 不可用，且浏览器不支持相对颜色语法，深灰面板保留自定义强度并使用默认灰色。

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

- [轮播边缘折射](src/site/examples/carousel-variants.vue)支持横向和纵向。传入 `bend` 开启 WebGL2，或用 `:bend="{ push: 2, split: 0.8 }"` 调整推移和色散。`:fade="{ edge: '16%', blur: 2 }"` 设置淡出宽度和模糊。默认只淡出。视频、动态画布、超过 16 张卡片或 WebGL2 不可用时使用固定 SVG 折射。
- [手风琴](src/site/examples/accordion.vue)用 `labels` 的 `previous`、`next`、`close` 设置胶囊按钮名称。上下方向键、Home 和 End 移动焦点，Esc 关闭回答并返回标题。
- [通知区域](src/site/examples/toast.vue)用 `aria-label` 命名，通过 `labels.close`、`labels.less` 和 `labels.clear` 翻译按钮。默认按 F6 进入或离开通知区域，独立队列可设置 `shortcut="F8"`。用 `pendingAnnouncement` 翻译异步操作的等待提示。
- [异步弹窗](src/site/examples/dialog-variants.vue)通过 `:confirm-action="save"` 等待保存。返回的 Promise 成功后关闭，失败时显示 `errorLabel` 并保留输入。双按钮空间不足时自动纵排。在 `#actions` 中组合 `GlassDialogFooter` 和 `GlassDialogClose` 可添加第三个操作，用 `variant="destructive"` 标记删除等危险操作。
- [邮箱输入框](src/site/examples/input.vue)支持 `autocomplete`、`inputmode`、`maxlength`、`aria-*` 等原生属性。用 `@focus`、`@input` 或 `@keydown` 接收原生事件，用 `v-model` 同步值。`class` 作用于玻璃外层，`inputClass` 作用于输入框。
- [输入错误提示](src/site/examples/input-variants.vue)用 `errorMessages` 匹配原生校验类型，外部 `error` 优先。提示默认 2 秒后隐藏，设置 `:error-hide-after="0"` 可保持显示。用 `errorClass` 设置样式，监听 `@error-shown-change` 为提示留出空间。
- [可拖动的导航栏](src/site/examples/tab-bar.vue)支持图文、纯图标和纯文字。按住标签左右拖动，松手后再切换页面。可用 `v-model` 控制选择，或用 `defaultValue` 设置初始项。在默认插槽中为每项放置同值的 [GlassTabBarPanel](src/site/examples/tab-bar-variants.vue)，默认保留草稿和滚动位置，设置 `:keep-mounted="false"` 可在离开时卸载内容。
- [底部抽屉](src/site/examples/sheet.vue)用 `v-model:snap` 控制高度，`#footer` 固定底部操作。[通知中心](src/site/examples/sheet-variants.vue)将抽屉与滑动列表组合，支持五种退场动画。
- [单选表单](src/site/examples/radio.vue)用 `v-model` 绑定选中值，设为 `null` 即可清空。可传入 `options`，也可在[默认插槽](src/site/examples/radio-variants.vue)中使用 `GlassRadio`。

### 搜索和选择框尺寸

[GlassSearch](src/site/examples/search-sizes.vue) 和 [GlassSelect](src/site/examples/select-sizes.vue) 接受 `size="sm"`、`size="md"` 或 `size="lg"`，高度分别为 36、48、56 px。默认使用 `md`。结果行、选项和图标随尺寸调整。可导入 `GlassSearchSize` 和 `GlassSelectSize` 类型。

选择框优先使用可见的 `label`。工具栏中可省略或留空，标签行不会占位。此时请提供 `aria-label` 或有意义的 `placeholder`，选中后仍会保留该名称。

### 默认选项与富内容搜索（v0.10.0）

省略 `v-model` 时，`GlassSelect` 自行管理选中值。用 `default-value="weekly"` 设置初始选项，[表单重置示例](src/site/examples/select-uncontrolled.vue)会恢复此值。绑定 `v-model` 时由父组件决定选择，传入 `null` 表示未选。两种用法都可监听 `@update:model-value`。

[GlassSelect 示例](src/site/examples/select-variants.vue)展示了如何自定义列表和搜索无结果时的提示。`#option` 会从 `options` 推断自定义字段的类型。下面的 `people` 数组中，每项都有 `value`、`label` 和 `role` 字段。

```vue
<GlassSelect v-model="person" label="负责人" :options="people" search="搜索姓名或职务">
  <template #option="{ option, selected }">
    <span>{{ option.label }} · {{ option.role }} <strong v-if="selected">已选</strong></span>
  </template>
  <template #empty="{ query }">没有找到“{{ query }}”，请换个名字试试。</template>
</GlassSelect>
```

`#option` 还提供原始数组中从 0 开始的 `index` 和当前搜索文字 `query`。搜索会匹配名称、分组和插槽内的文字，例如职务。可在选项上设置 `keywords: ['zhangsan', 'zs']` 补充拼音和别名。默认触发器和选项的可访问名称仍使用 `option.label`，表单提交 `value`。选择框负责整行交互，请避免嵌套按钮或链接。省略 `#empty` 时，搜索无结果的提示由 `empty` 属性指定。

## 渲染与性能

玻璃折射依赖 WebGL2。不可用时，`GlassCard` 使用 CSS 磨砂样式。滑杆、开关、单选框和复选框在等待玻璃绘制时仍可操作。扫幕转场依赖 View Transition API，若 `sweepPage()` 返回 `false`，请自行执行一次页面更新。

v0.11.0 让单独可见的滑块利用提前到达的触摸事件，并减少加载选择框时的同步查询。选择框和搜索框支持三种尺寸。生产构建精简了着色器源码。[性能对照和测量范围](https://github.com/TuDouPn/LiquidGlass-Vue/blob/v0.11.0/perf/results/pr18-tuning-20261230/README.md)

v0.10.0 优先更新正在拖动的滑块，减少多个滑块联动时的 GPU 复制。共享渲染器会隔离单个视图的绘制异常。官网按页面和语言加载文档，提供预渲染的中英文页面。[滑块对照与测量限制](https://github.com/TuDouPn/LiquidGlass-Vue/blob/v0.10.0/perf/results/slider-gpu-20261228/README.md)

v0.9.0 优化了着色器加载和滚动时的背景采样。可在[交互测试页](https://www.liquidglass-vue.cn/perf)查看测试场景，或查阅[冷启动对照](perf/results/cold-start-20261225/README.md)和[运行时对照](perf/results/runtime-20261225/README.md)。报告列出了设备、浏览器、各轮数据和测量限制。

### 触屏和低配设备

浏览器不支持并行编译着色器，且主要指针为触摸或逻辑处理器不超过 4 个时，共享玻璃层自动使用轻量着色器。它减少模糊采样并省略边缘环境倒影，保留背景折射。滑块、开关和复选框仍使用独立的 WebGL 渲染器。要覆盖自动选择，在创建第一个玻璃组件前给 `<html>` 设置 `data-glass-quality="full"` 或 `data-glass-quality="light"`。

轻量模式下，触屏滚动页面时静态卡片保留上一帧，新进入视口的卡片可以先显示 CSS 样式。停滚约 140 ms 后，逐帧恢复待绘制卡片。在 `<html>` 上设置 `data-glass-scroll="defer"` 可让完整模式也采用这个策略，设置 `data-glass-scroll="live"` 可关闭延迟。使用 `live` 或 `swell` 的卡片、滑块和弹窗继续正常更新。

### 背景采样与离屏回收（v0.10.0）

内置背景快照会跳过浏览器禁止读取的图片、视频和画布，继续绘制其他来源。动态画布和视频恢复可读后，下次采样会重新纳入画面。需要采样跨域媒体时，请让资源服务器允许跨域读取，并在设置媒体地址前配置对应的 `crossorigin` 属性。[跨域与恢复测试](https://github.com/TuDouPn/LiquidGlass-Vue/blob/8b9e135b8fd4fa91758f207d5c1af870e7e60791/perf/results/visibility-20261226/README.md)

玻璃视图短暂离屏时仍可复用缓存。已绘制的视图持续离屏约两秒后可释放中间纹理，返回时保留最后一帧直到新画面就绪。[离屏与返屏测试](https://github.com/TuDouPn/LiquidGlass-Vue/blob/8b9e135b8fd4fa91758f207d5c1af870e7e60791/perf/results/offscreen-20261226/README.md)

<details>
<summary>自定义动画玻璃体（实验性 API）</summary>

在 `onMounted` 中调用 `getGlassEngine()`，通过 `engine.add(view)` 注册 `GlassView`，在 `onUnmounted` 中调用 `engine.remove(view)`。服务端或 WebGL2 不可用时，引擎返回 `null`。请保留静态样式，并在 `view.lost()` 中恢复它。

可见性变化时更新 `view.visible` 并调用 `engine.wake()`。同一视图一次收到多条可见性通知时，采用最后一条。可选的 `view.releaseOffscreen()` 用于清理私有快照，下次绘制时按需重建。

连续动画在 `step(dt, reducedMotion)` 中更新，离屏或用户要求减少动态效果时返回 `false`。使用外部时钟时，设置 `view.repaint = true` 后调用 `engine.wake()`。[查看自定义玻璃体示例](src/site/HeroGlass.vue)

引擎在视图间共享临时画布。自定义 `refraction.paint(back, front, reuse?)` 需要在首次绘制、尺寸变化或纹理回收后完整绘制所需图层。仅有背景时，可用 `paint(back, _front = back, reuse = false)` 保持单层模式。

当 `reuse === true` 且所有图层都没变化时，可以直接返回 `false` 跳过合成和上传。双层透镜可返回 `'back'` 或 `'front'` 指明唯一变化的图层。默认上传两层。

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

轻量着色器改编自 [NegarHoldings 的 Vue 移植版](https://github.com/NegarHoldings/vue-liquid-glass/blob/35432195b81536bf9498770d2377032d13c5c646/src/components/liquid-glass/engine.ts)（MIT）。
