# LiquidGlass-Vue

[简体中文](README.md) · **English**

Liquid glass components for Vue 3. Place a card over a photo, drag a slider, or switch tabs to see the backdrop bend at the edges and highlights follow your gestures.

[Live demo](https://www.liquidglass-vue.cn/) · [Quick start](#quick-start) · [Components](#components) · [Playground](https://www.liquidglass-vue.cn/playground) · [Changelog](https://www.liquidglass-vue.cn/guide/changelog) · [npm](https://www.npmjs.com/package/@thegw/liquidglass-vue)

[![LiquidGlass-Vue homepage with a glass panel, transparency slider, and five scene controls over a misty valley](docs/assets/home-en.jpg)](https://www.liquidglass-vue.cn/)

Open the demo and switch from Dunes to Aurora. Watch the card and its material selector change color together. [Homepage source](src/site/HeroScene.vue) · [Demo video](docs/assets/LiquidGlass-Vue-Macro-Square-SFX.mp4)

## Quick start

Install the package in a Vue 3 project running Vue 3.5 or later (`^3.5.0`). It includes styles and TypeScript declarations.

```sh
npm install @thegw/liquidglass-vue
```

Import the styles once in your app entry point, usually `src/main.ts`.

```ts
import '@thegw/liquidglass-vue/style.css'
```

Paste this example into `App.vue`. Drag the slider to 100% to remove the tint and blur. The edges of the card still refract the bands of color behind it.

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
      <GlassSlider v-model="transparency" label="Transparency (%)" :max="100" />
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

## Choose a glass surface

| `surface` | Appearance | Try it on |
| --- | --- | --- |
| `liquid` (default) | Visible detail with pronounced refraction at the edges | Cards over photos, navigation bars |
| `frosted` | A softened background that keeps text and icons readable | Menus, segmented controls |
| `hybrid` | Frosted glass with brighter edge highlights | Buttons, draggable controls |

Wrap a group of components in `<GlassSurfaceProvider surface="hybrid">` to give them the same surface. A component’s own `surface` takes precedence over the nearest provider. The component demos start in hybrid mode. [GlassCard](https://www.liquidglass-vue.cn/components/card#api) also supports a transparent `clear` surface.

- **Transparency.** On liquid cards, `tint` controls the amount of color and `blur` softens the backdrop. Use `tintAmount` to adjust the frost on frosted cards. Try your own image in the [Playground](https://www.liquidglass-vue.cn/playground).
- **Moving backdrops.** Enable `live` on each layer that needs to follow the background. Since [v0.9.0](https://github.com/TuDouPn/LiquidGlass-Vue/releases/tag/v0.9.0), frosted and hybrid [GlassTabs](https://www.liquidglass-vue.cn/components/tabs#api) can sample the changing backdrop inside a card. Leave `live` off for static backgrounds.

## Components

The [catalog](https://www.liquidglass-vue.cn/components) covers 26 component groups and a page transition. Follow a link for an interactive demo, Vue code, and API reference.

| Use case | Components and utilities |
| --- | --- |
| Actions | [GlassButton](https://www.liquidglass-vue.cn/components/button) · [GlassActionButton](https://www.liquidglass-vue.cn/components/action-button) · [GlassButtonGroup](https://www.liquidglass-vue.cn/components/button-group) · [GlassSlideToConfirm](https://www.liquidglass-vue.cn/components/slide-to-confirm) · [GlassSwipeList](https://www.liquidglass-vue.cn/components/swipe-list) |
| Navigation and menus | [GlassTabBar](https://www.liquidglass-vue.cn/components/tab-bar) · [GlassTabs](https://www.liquidglass-vue.cn/components/tabs) · [GlassDropdownMenu](https://www.liquidglass-vue.cn/components/dropdown-menu) · [GlassMenu](https://www.liquidglass-vue.cn/components/menu) |
| Display | [GlassCard](https://www.liquidglass-vue.cn/components/card) · [GlassCarousel](https://www.liquidglass-vue.cn/components/carousel) · [GlassBadge](https://www.liquidglass-vue.cn/components/badge) · [GlassPopover](https://www.liquidglass-vue.cn/components/popover) · [GlassAccordion](https://www.liquidglass-vue.cn/components/accordion) |
| Input and selection | [GlassInput](https://www.liquidglass-vue.cn/components/input) · [GlassSearch](https://www.liquidglass-vue.cn/components/search) · [GlassSelect](https://www.liquidglass-vue.cn/components/select) · [GlassDateReel](https://www.liquidglass-vue.cn/components/date-reel) |
| Values and states | [GlassSlider](https://www.liquidglass-vue.cn/components/slider) · [GlassSwitch](https://www.liquidglass-vue.cn/components/switch) · [GlassCheckbox](https://www.liquidglass-vue.cn/components/checkbox) · [GlassRadioGroup and GlassRadio](https://www.liquidglass-vue.cn/components/radio) |
| Overlays and feedback | [GlassSheet](https://www.liquidglass-vue.cn/components/sheet) · [GlassDialog](https://www.liquidglass-vue.cn/components/dialog) · [GlassToaster and toast()](https://www.liquidglass-vue.cn/components/toast) · [GlassThinkingOrbs](https://www.liquidglass-vue.cn/components/thinking-orbs) |
| Page transitions | [sweepPage() and sweepFrom()](https://www.liquidglass-vue.cn/components/sweep) |

[All exports and types](src/components/index.ts) · [Example source](src/site/examples/) · [AI integration](https://www.liquidglass-vue.cn/guide/ai) · [Documentation for tools](https://www.liquidglass-vue.cn/llms.txt)

### Examples

- [Draggable tab bar](src/site/examples/tab-bar.vue) supports icons, text, or both. Drag across the tabs to preview a selection and release to switch views.
- [Bottom sheet](src/site/examples/sheet.vue) uses `v-model:snap` to control height and `#footer` to pin actions. The [notification center](src/site/examples/sheet-variants.vue) combines a sheet with a swipe list and five exit animations.
- [Radio group](src/site/examples/radio.vue) binds the selection with `v-model`. Set it to `null` to clear it. Pass `options` or place `GlassRadio` components in the [default slot](src/site/examples/radio-variants.vue).

## Rendering and performance

Refraction uses WebGL2. When it’s unavailable, `GlassCard` falls back to CSS frosting. Sliders, switches, radio buttons, and checkboxes remain usable while the glass renderer starts. Sweep transitions use the View Transition API. If `sweepPage()` returns `false`, run the page update once yourself.

v0.9.0 improves shader loading and background sampling during scrolling. Explore the [interaction tests](https://www.liquidglass-vue.cn/perf) or read the [cold start](perf/results/cold-start-20261225/README.md) and [runtime](perf/results/runtime-20261225/README.md) comparisons. Each report identifies the hardware, browser, individual runs, and measurement limits.

<details>
<summary>Custom animated glass (experimental API)</summary>

Call `getGlassEngine()` in `onMounted`, register a `GlassView` with `engine.add(view)`, and call `engine.remove(view)` in `onUnmounted`. The engine returns `null` during SSR or when WebGL2 is unavailable. Keep a static fallback and restore it in `view.lost()`.

For continuous motion, update the view in `step(dt, reducedMotion)`. Return `false` when offscreen or when the user prefers reduced motion. For an external clock, set `view.repaint = true` and call `engine.wake()`. [Custom glass example](src/site/HeroGlass.vue)

</details>

## Development and contributing

Use Node.js 22.12 or later. From the repository root, run the following commands to start the bilingual documentation site.

```sh
npm ci
npm run dev
```

| Command | Purpose |
| --- | --- |
| `npm run check` | Check Vue and TypeScript types |
| `npm run build` | Check types, build the site and library, and verify static assets |
| `npm run build:lib` | Build the library’s JavaScript, CSS, and type declarations |
| `npm run preview` | Preview the built site |
| `node perf/kit/check-glass.mjs` | Check glass rendering and interactions |

[Components](src/components/) · [Rendering engine](src/components/upstream/) · [Documentation site](src/site/) · [Performance testing](perf/README.md) · [Release runbook](RELEASE.md)

Pull requests are welcome. When [reporting a bug](https://github.com/TuDouPn/LiquidGlass-Vue/issues), include the component name, browser version, and steps to reproduce the issue. Thanks to [十万](https://github.com/zhl2360074342) for contributing the radio controls.

## Upstream and license

LiquidGlass-Vue is a Vue 3 port of Bilal Abdullah Gürşen’s [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass), based on [commit `476bd84`](https://github.com/bilalgursen/liquid-glass/commit/476bd84cf60d344ce76c76625bfde2ece43bfe4b). The project uses the [MIT license](LICENSE). The source and npm package retain the [upstream license and copyright notice](LICENSE.upstream).
