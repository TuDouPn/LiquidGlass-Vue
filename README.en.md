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

Wrap a group of components in `<GlassSurfaceProvider surface="hybrid">` to give them the same surface. A component’s own `surface` takes precedence over the nearest provider. The homepage and most component demos start in hybrid mode. The [GlassCard](https://www.liquidglass-vue.cn/components/card#api) demo starts in frosted mode. Cards also support a transparent `clear` surface.

- **Transparency.** On liquid cards, `tint` controls the amount of color and `blur` softens the backdrop. Use `tintAmount` to adjust the frost on frosted cards. Try your own image in the [Playground](https://www.liquidglass-vue.cn/playground).
- **Moving backdrops.** Enable `live` on each layer that needs to follow the background. Since [v0.9.0](https://github.com/TuDouPn/LiquidGlass-Vue/releases/tag/v0.9.0), frosted and hybrid [GlassTabs](https://www.liquidglass-vue.cn/components/tabs#api) can sample the changing backdrop inside a card. Leave `live` off for static backgrounds.

### Dark panels (v0.10.0)

On dark backgrounds, `hybrid` and `frosted` panels default to a 70% `#333333` tint. The library still defaults to `liquid`, which keeps its black tint on dark backgrounds. Light panels are unchanged.

- Set `surface` directly on `GlassMenu`, `GlassDropdownMenu`, `GlassPopover`, or `GlassSelect`. Submenus follow the parent menu. To keep one dropdown black on a page using hybrid glass, set `surface="liquid"` on [GlassSelect](src/site/examples/select.vue).
- `GlassDialog`, `GlassToaster`, and `GlassAccordion` use the nearest `GlassSurfaceProvider`. Set the strength with `tint`. On dark backgrounds, `hybrid` and `frosted` prefer `optics.dark.tint`. Set it to `0` to remove the tint. Liquid still selects optical settings by the brightness of the tint color. [Toast example](src/site/examples/toast.vue)
- Set the dark color with `optics.dark.tintColor`. An explicit `optics.tintColor` or the host's inherited `--glass-tint` takes priority. Browsers without both WebGL2 and relative color syntax use the default gray with the specified strength.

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

- [Carousel edge refraction](src/site/examples/carousel-variants.vue) works in both orientations. Enable `bend` for WebGL2 or set `:bend="{ push: 2, split: 0.8 }"` to tune displacement and color separation. Use `:fade="{ edge: '16%', blur: 2 }"` for fade width and blur. Only fading is on by default. Video, canvas, more than 16 slides or unavailable WebGL2 use fixed SVG displacement.
- [Accordion](src/site/examples/accordion.vue) accepts `labels` with `previous`, `next` and `close`. Use Up, Down, Home and End to move focus. Escape closes the open pill and returns to its heading.
- Name the [toast region](src/site/examples/toast.vue) with `aria-label` and localize `labels.close`, `labels.less`, `labels.clear` and `pendingAnnouncement`. F6 enters or leaves the region by default. Give separate queues distinct shortcuts such as `shortcut="F8"`.
- [Async dialogs](src/site/examples/dialog-variants.vue) use `:confirm-action="save"` to close when a Promise resolves. Rejection keeps the input and shows `errorLabel`. Two buttons stack when space runs out. Use `GlassDialogFooter` and `GlassDialogClose` in `#actions` to add a third action and mark destructive choices with `variant="destructive"`.
- The [email input](src/site/examples/input.vue) accepts native attributes such as `autocomplete`, `inputmode`, `maxlength` and `aria-*`. Listen for native events with `@focus`, `@input` or `@keydown` and bind the value with `v-model`. Use `class` for the glass and `inputClass` for the input.
- [Input errors](src/site/examples/input-variants.vue) use `errorMessages` to match native validity flags. An external `error` takes priority. The pill hides after two seconds by default. Set `:error-hide-after="0"` to keep it visible, style it with `errorClass`, and listen for `@error-shown-change` to make room for it.
- [Draggable tab bar](src/site/examples/tab-bar.vue) supports icons, text, or both. Drag to preview and release to switch views. Control selection with `v-model` or set an initial `defaultValue`. Add a matching [GlassTabBarPanel](src/site/examples/tab-bar-variants.vue) for each item in the default slot. Panels retain drafts and scroll positions by default. Use `:keep-mounted="false"` to unmount content on exit.
- [Bottom sheet](src/site/examples/sheet.vue) uses `v-model:snap` to control height and `#footer` to pin actions. The [notification center](src/site/examples/sheet-variants.vue) combines a sheet with a swipe list and five exit animations.
- [Radio group](src/site/examples/radio.vue) binds the selection with `v-model`. Set it to `null` to clear it. Pass `options` or place `GlassRadio` components in the [default slot](src/site/examples/radio-variants.vue).

### Search and select sizes

[GlassSearch](src/site/examples/search-sizes.vue) and [GlassSelect](src/site/examples/select-sizes.vue) accept `size="sm"`, `size="md"` or `size="lg"` for heights of 36, 48 and 56 px. The default is `md`. Rows, options and icons resize with the control. Both `GlassSearchSize` and `GlassSelectSize` are exported.

Prefer a visible `label` on a select. In a toolbar, an omitted or blank label takes no space. Provide `aria-label` or a descriptive `placeholder` to keep a stable accessible name after selection.

### Default selections and rich option search (v0.10.0)

Omit `v-model` to let `GlassSelect` manage its selection. Set `default-value="weekly"` to choose the initial option and restore it on [form reset](src/site/examples/select-uncontrolled.vue). With `v-model`, the parent controls the value and `null` means no selection. Both modes support `@update:model-value`.

The [GlassSelect example](src/site/examples/select-variants.vue) shows how to customize rows and empty search results. The `#option` slot infers custom fields from `options`. Here, each entry in `people` has a `value`, a `label` and a `role`.

```vue
<GlassSelect v-model="person" label="Assignee" :options="people" search="Search names or roles">
  <template #option="{ option, selected }">
    <span>{{ option.label }} · {{ option.role }} <strong v-if="selected">Selected</strong></span>
  </template>
  <template #empty="{ query }">No match for “{{ query }}”. Try another name.</template>
</GlassSelect>
```

`#option` also exposes the zero-based `index` in the original array and the current search text as `query`. Search matches labels, groups and rendered text such as the role. Add aliases with `keywords: ['zhangsan', 'zs']` on an option. The default trigger and accessible name use `option.label`. Forms submit `value`. The select handles row interaction, so avoid nesting buttons or links. Omit `#empty` to use the message from the `empty` prop.

## Rendering and performance

Refraction uses WebGL2. When it’s unavailable, `GlassCard` falls back to CSS frosting. Sliders, switches, radio buttons, and checkboxes remain usable while the glass renderer starts. Sweep transitions use the View Transition API. If `sweepPage()` returns `false`, run the page update once yourself.

v0.11.0 uses early touch samples when only one slider is visible and reduces synchronous queries while loading selects. Select and Search support three sizes. Production builds ship more compact shader sources. [Benchmarks and test conditions](https://github.com/TuDouPn/LiquidGlass-Vue/blob/v0.11.0/perf/results/pr18-tuning-20261230/README.md)

v0.10.0 draws the active slider first and reduces GPU copies for linked sliders. The shared renderer isolates a failed view so others can keep drawing. The site prerenders Chinese and English pages and loads documentation by route and language. [Slider measurements and limitations](https://github.com/TuDouPn/LiquidGlass-Vue/blob/v0.10.0/perf/results/slider-gpu-20261228/README.md)

v0.9.0 improves shader loading and background sampling during scrolling. Explore the [interaction tests](https://www.liquidglass-vue.cn/perf) or read the [cold start](perf/results/cold-start-20261225/README.md) and [runtime](perf/results/runtime-20261225/README.md) comparisons. Each report identifies the hardware, browser, individual runs, and measurement limits.

### Touch and lower-powered devices

When parallel shader compilation is unavailable and the primary pointer is coarse or the device reports at most four logical processors, the shared layer uses a lighter shader. It reduces blur samples and skips environmental rim reflections while retaining refraction. Sliders, switches and checkboxes keep their dedicated WebGL renderer. To override the automatic choice, set `data-glass-quality="full"` or `data-glass-quality="light"` on `<html>` before the first glass component mounts.

In light mode, static cards can hold the previous frame while the document scrolls on touch devices. Newly visible cards may show CSS until rendering resumes about 140 ms after scrolling stops, one waiting card per frame. Set `data-glass-scroll="defer"` on `<html>` to opt in with the full shader or `data-glass-scroll="live"` to opt out. Cards with `live` or `swell`, sliders and popups continue updating.

### Backdrop sampling and offscreen cleanup (v0.10.0)

Built-in snapshots skip images, videos, and canvases the browser blocks while continuing to draw other sources. A video or canvas that becomes readable again can appear in the next snapshot. To sample cross-origin media, enable CORS on the media server and set the appropriate `crossorigin` attribute before assigning the source URL. [Cross-origin and recovery tests](https://github.com/TuDouPn/LiquidGlass-Vue/blob/8b9e135b8fd4fa91758f207d5c1af870e7e60791/perf/results/visibility-20261226/README.md)

Views can reuse cached textures after a brief scroll out of view. After about two seconds offscreen, a rendered view can release intermediate textures. The last frame stays visible on return until the next draw. [Offscreen and reentry tests](https://github.com/TuDouPn/LiquidGlass-Vue/blob/8b9e135b8fd4fa91758f207d5c1af870e7e60791/perf/results/offscreen-20261226/README.md)

<details>
<summary>Custom animated glass (experimental API)</summary>

Call `getGlassEngine()` in `onMounted`, register a `GlassView` with `engine.add(view)`, and call `engine.remove(view)` in `onUnmounted`. The engine returns `null` during SSR or when WebGL2 is unavailable. Keep a static fallback and restore it in `view.lost()`.

Update `view.visible` and call `engine.wake()` when visibility changes. If a batch contains multiple entries for one view, use the last entry for that view. Implement the optional `view.releaseOffscreen()` callback to discard private snapshots and rebuild them on the next draw.

For continuous motion, update the view in `step(dt, reducedMotion)`. Return `false` when offscreen or when the user prefers reduced motion. For an external clock, set `view.repaint = true` and call `engine.wake()`. [Custom glass example](src/site/HeroGlass.vue)

The engine shares scratch canvases across views. In a custom `refraction.paint(back, front, reuse?)`, draw all required layers on first use, after resizing, or after texture eviction. For a single background layer, use `paint(back, _front = back, reuse = false)`.

When `reuse === true` and all layers are unchanged, return `false` immediately to skip composition and uploads. For a two-layer lens, return `'back'` or `'front'` to identify the only changed layer. By default, the engine uploads both layers.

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

The lightweight shader adapts the [NegarHoldings Vue port](https://github.com/NegarHoldings/vue-liquid-glass/blob/35432195b81536bf9498770d2377032d13c5c646/src/components/liquid-glass/engine.ts) (MIT).
