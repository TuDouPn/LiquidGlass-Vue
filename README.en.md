# LiquidGlass-Vue

[简体中文](README.md) · **English**

[![Watch the LiquidGlass-Vue demo video](docs/assets/readme-preview.png)](docs/assets/LiquidGlass-Vue-Macro-Square-SFX.mp4)

An open-source Liquid Glass component library for Vue 3. Glass surfaces refract the colors and patterns behind them in real time, with highlights and subtle color dispersion around the edges. The project includes 26 components, a sweep transition, and bilingual Chinese and English documentation with interactive demos, source examples, and API references.

[Watch the video](docs/assets/LiquidGlass-Vue-Macro-Square-SFX.mp4) · [Live demo](https://www.liquidglass-vue.cn/) · [Local preview](#local-preview) · [Installation](#installation) · [Components](#components) · [Contributing](#contributing)

## Local preview

Clone or download this repository and use Node.js 22.12 or later. Install dependencies and start the documentation site from the repository root.

```sh
npm ci
npm run dev
```

Open the URL printed in your terminal and select 组件 (Components). Each component page has an interactive preview and a 代码 (Code) tab with the Vue source. To see the glass rendering in action, start with the [GlassCard animated backdrop](src/site/examples/card.vue) or the [GlassSlider optics controls](src/site/examples/slider-variants.vue).

## Installation

The library supports Vue 3.5 projects and ships with styles and TypeScript declarations. Install it from your Vue project directory.

```sh
npm install @thegw/liquidglass-vue
```

Import the stylesheet once in your application entry point, such as `src/main.ts`.

```ts
import '@thegw/liquidglass-vue/style.css'
```

Import the components you need in a Vue single-file component. This example places a card and button over a colored backdrop so you can see the refraction and the button's press feedback.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { GlassButton, GlassCard } from '@thegw/liquidglass-vue'

const count = ref(0)
</script>

<template>
  <div class="scene">
    <GlassCard class="card">
      <p aria-live="polite">Clicks: {{ count }}</p>
      <GlassButton @click="count++">Click me</GlassButton>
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

## Components

| Category | Components |
| --- | --- |
| Actions | `GlassButton`, `GlassActionButton`, `GlassButtonGroup`, [GlassTabBar](src/site/examples/tab-bar.vue), `GlassTabs`, `GlassSlideToConfirm`, `GlassSwipeList`, `GlassDropdownMenu`, `GlassMenu` |
| Display | `GlassCard`, `GlassCarousel`, `GlassBadge`, `GlassPopover`, `GlassAccordion` |
| Forms | `GlassInput`, `GlassSearch`, `GlassSelect`, `GlassSlider`, `GlassSwitch`, `GlassCheckbox`, [GlassRadioGroup](src/site/examples/radio.vue), `GlassRadio`, `GlassDateReel` |
| Feedback | `GlassThinkingOrbs`, [GlassSheet](src/site/examples/sheet.vue), `GlassDialog`, `GlassToaster`, and `toast()` |
| Page transitions | `sweepPage()` and `sweepFrom()` |

Browse the [interactive example source](src/site/examples/) or the [full list of exports](src/components/index.ts).

[GlassRadioGroup](src/site/examples/radio.vue) binds the selection with `v-model`. Set it to `null` to clear the field. Pass `options` or use `GlassRadio` in the [default slot](src/site/examples/radio-variants.vue). Set `name` to submit the selected value. Thanks to [@zhl2360074342](https://github.com/zhl2360074342) for contributing these controls.

[GlassTabBar](src/site/examples/tab-bar.vue) supports `mode="both"` (icons and labels, the default), `mode="icon"`, and `mode="text"`. Scrolling down collapses the default to icons. Icon-only and text-only modes keep their content. Use `:mode="{ expanded: 'both', collapsed: 'text' }"` to set each state independently. Supply a `label` for every item. Items without icons display their labels. Drag horizontally and release even outside the bar to select the highlighted tab. Drag back to the current tab before releasing to stay on the same page.

[GlassSheet](src/site/examples/sheet.vue) uses `v-model` for visibility and `v-model:snap` for the current height fraction. With `:snap-points="[0.3, 0.6, 0.9]"`, initialize `snap` to `0.6` to open at 60% of the viewport height. Tap or drag the handle to resize. Content in the default slot scrolls independently at every height. Pin actions in `#footer`.

`showClose` defaults to `true`. Set `:show-close="false"` to hide the top-right close button. By default, you can still tap the backdrop, pull the handle down or press Escape. If you also set `:dismissible="false"`, provide a close action in the body or footer.

In the [music notifications example](src/site/examples/sheet-variants.vue), choose an exit animation and adjust speed and glass transparency outside the sheet, then select “View notifications”. Swipe left to mark a notification as read or unread, or delete it. Use `:tint="(100 - transparency) / 100"` to convert a percentage to tint strength while keeping the content and blur radius unchanged. The sheet reuses its backdrop during motion by default. Enable `live` for moving backgrounds such as video.

Set `exitAnimation` on [GlassSwipeList](src/site/examples/swipe-list-variants.vue) to `particles` (default), `slide`, `scale`, `fold`, or `liquid`. For example, `<GlassSwipeList :items="items" exit-animation="liquid" />` makes each removed row merge into a drop as the following rows move up. Use stable item IDs and keep the list mounted with an empty array when clearing it. Reduced motion skips the animation.

Choose a material preset in the [Glass Playground](https://www.liquidglass-vue.cn/playground), adjust refraction, dispersion and blur, and drag the glass to see the effect. You can also use a local photo as the background. Images stay in your browser.

With `focusableWhenDisabled`, a disabled `GlassActionButton` stays in the keyboard tab order. Disabled, pending and successful buttons block repeated submits.

Import the types `GlassActionSweep`, `GlassButtonGroupSize`, `GlassSearchItem` and `GlassSearchLayer` directly from `@thegw/liquidglass-vue`.

### Glass surfaces

The library defaults to liquid glass (`liquid`), including cards and tab bars. The surface switchers in the component docs start on hybrid glass (`hybrid`). To match the preview, set `surface="hybrid"` on a component or wrap a section in `GlassSurfaceProvider`. A component’s own `surface` takes precedence over the nearest provider.

Use `GlassSurfaceProvider` to style `GlassAccordion`, `GlassCarousel`, `GlassSheet`, `GlassSwipeList`, `GlassThinkingOrbs` and `GlassToaster`. On selects and menus, `surface` controls the trigger. The open panel has its own optics. Inside a hybrid provider, specify `surface="liquid"` to tune liquid glass with `tint`, `blur` or `optics`.

The button below inherits hybrid glass while the card explicitly uses frosted glass. Hybrid cards switch to liquid glass on dark backgrounds. Button groups keep their `bg-*` color.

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

Frosted and clear cards adapt to the background unless `:adaptive="false"`. Use `tintAmount` (0–1 or `clear`, `default`, `tinted`) for frost intensity. `hybrid` adds a moving highlight. [Tab Bar](src/site/examples/tab-bar.vue) accepts `optics` and a choice of `lens="liquid"` or `lens="frosted"`. [Select](src/site/examples/select.vue) accepts a `search` placeholder, a `group` on each option and an `empty` message.

## Rendering and compatibility

- **Backdrop refraction** uses WebGL2. `GlassCard` falls back to CSS frosting when WebGL2 is unavailable. Refraction is easiest to see over patterns, text, or blocks of color.
- **Moving backdrops** can be sampled by both layers of glass. Set `live` on `GlassCard` and on any frosted or hybrid `GlassTabs` inside it. Leave it off for static backgrounds.
- **Sweep transitions** use the browser's View Transition API. When `sweepPage()` returns `false`, run the original page update directly. [Sweep example](src/site/examples/sweep.vue)

### Custom animated glass (experimental API)

Import `getGlassEngine`, `GlassEngine`, and `GlassView` from the package root to share the renderer with components using the same copy of the library. This API may change in future releases.

```ts
import { getGlassEngine, type GlassEngine, type GlassView } from '@thegw/liquidglass-vue'

// Call in onMounted and run the returned cleanup in onUnmounted.
function attachGlass(view: GlassView) {
  const engine: GlassEngine | null = getGlassEngine()
  if (!engine) return
  engine.add(view)
  return () => engine.remove(view)
}
```

`getGlassEngine()` returns `null` during SSR or when WebGL2 is unavailable. Keep a static fallback and restore it in `view.lost()`. For continuous motion, update geometry in `step(dt, reducedMotion)` and return `true` while animating. Return `false` when offscreen or when reduced motion is requested. For externally timed updates, set `view.repaint = true` and call `engine.wake()`. See the [custom glass example](src/site/HeroGlass.vue).

## Development and builds

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the documentation site's development server |
| `npm run check` | Check Vue and TypeScript types |
| `npm run build` | Check types and build the documentation site and library |
| `npm run build:lib` | Build the library's JavaScript, CSS, and type declarations |
| `npm run preview` | Preview the built documentation site |

Component source lives in [`src/components/`](src/components/). Rendering and motion code lives in [`src/components/upstream/`](src/components/upstream/), and the documentation site and examples are in [`src/site/`](src/site/). The site builds to `dist/` and the library builds to `dist-lib/`.

To test changes from source, run `npm run build:lib` and `npm pack` in this repository, then install the tarball in your Vue project with `npm install ./thegw-liquidglass-vue-0.9.0.tgz`. Use the actual filename printed by `npm pack`. [Release runbook (Chinese)](RELEASE.md)

## Contributing

Use GitHub Issues to report bugs or discuss features. Pull requests are welcome. For a rendering or interaction issue, include the component name, browser version, and steps to reproduce it. When changing a component, use its documentation example to check the behavior and run `npm run check` before submitting.

## Upstream and license

LiquidGlass-Vue is a Vue 3 port of Bilal Abdullah Gürşen's Liquid Glass UI, based on upstream commit `476bd84`. [Upstream repository](https://github.com/bilalgursen/liquid-glass) · [Base commit](https://github.com/bilalgursen/liquid-glass/commit/476bd84cf60d344ce76c76625bfde2ece43bfe4b)

The project is MIT-licensed. The source and npm package include the upstream copyright and license notice. [Project license](LICENSE) · [Upstream license](LICENSE.upstream)
