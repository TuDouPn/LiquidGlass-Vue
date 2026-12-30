---
name: liquidglass-vue
description: Use LiquidGlass-Vue components in Vue 3 projects. Use when asked to install @thegw/liquidglass-vue, choose compatible glass controls, or implement an interface using this library.
license: MIT
---

# LiquidGlass-Vue

## Install and import

Check the project's package manager and installed Vue version. The library expects Vue 3.5 or later within Vue 3. Install the named npm package using the project's existing package manager if needed.

```sh
npm install @thegw/liquidglass-vue
```

Import the stylesheet once in the application entry and import the components you use by name from `@thegw/liquidglass-vue`.

```ts
import '@thegw/liquidglass-vue/style.css'
```

## Find the right component

Use the [component manifest](https://www.liquidglass-vue.cn/agent/index.json) for the published version, component names and localized URLs. For a new project start with the [quick start](https://www.liquidglass-vue.cn/agent/quickstart.md). Read the [documentation index](https://www.liquidglass-vue.cn/llms.txt). Follow the Markdown link for each component you need. Its documentation contains the intended use, API, accessibility notes, and Vue examples.

- Use `GlassButton` for a direct action, `GlassActionButton` for asynchronous progress, or `GlassSlideToConfirm` for deliberate confirmation.
- Choose `liquid`, `frosted` or `hybrid` with the component's `surface` prop or a parent `GlassSurfaceProvider`. A local choice takes precedence over the nearest provider. Without either, the library defaults to `liquid`, including cards and tab bars. The component documentation examples opt into `hybrid`. Hybrid cards switch to liquid on dark backgrounds. Only cards add `surface="clear"`. Their `adaptive` prop controls background contrast for frosted and clear surfaces.
- Set `search` on `GlassSelect` to search labels, group names, text in `#option` and optional `keywords` arrays. Use `empty` or `#empty` for no results. Bind `v-model` for a controlled selection or use `defaultValue` without a binding to restore a default on form reset.
- Use `GlassTabBar` for bottom navigation. Bind the active destination with `v-model`. Set `inline` and pass a `scrollTarget` inside a scrolling preview. Use `mode="both"`, `mode="icon"`, `mode="text"`, or `:mode="{ expanded: 'both', collapsed: 'text' }"`. Keep a label on every item, including icon-only destinations.
- Use `GlassTabs` to switch views and `GlassSelect` to choose a value from known options.
- Use `GlassCarousel` with `bend` for WebGL2 edge refraction of static slides. Set `bend.split` to 0 to remove color separation. The `fade` option takes `edge` and `blur`. Leave bend off for a lightweight fade-only carousel.
- Translate `GlassAccordion` controls with `labels.previous`, `labels.next` and `labels.close`. Give each `GlassToaster` an accessible region name, localized `labels.close`, `labels.less`, `labels.clear` and `pendingAnnouncement`. F6 focuses notifications by default. Use distinct shortcuts for separate queues.
- Use `GlassInput` for a form field or `GlassSearch` for results grouped by category.
- Use `GlassInput` with `errorMessages` to localize native validity flags such as `valueMissing` and `typeMismatch`. Clear external `error` messages in your app. Use `:error-hide-after="0"` to keep the error visible and `@error-shown-change` to make room below the field.
- Use `GlassSwipeList` for rows with swipe actions. Keep item IDs stable and remove an item in the parent's `@action` handler to trigger its exit. Set `exit-animation` to `particles` (default), `slide`, `scale`, `fold`, or `liquid`. Keep the list mounted when clearing the last item.
- Use `GlassRadioGroup` for a single choice from a short list. Bind a string or `null` with `v-model` and supply `options` or slotted `GlassRadio` items with unique string values. Set `name` for native form submission.
- Use `GlassSheet` for a bottom sheet with independently scrollable content and optional pinned actions in `#footer`. Provide a `title`, bind visibility with `v-model`, and optionally bind `v-model:snap` to a height fraction from `snapPoints` (for example, `0.6`). The handle controls height. Use `tempo="quick"` for 2× speed or set `speed` to a multiplier from 0.5 to 3. Set `:show-close="false"` to hide the default close button. If `dismissible` is also false, provide a keyboard-accessible close action.
- Use `GlassDialog` for modal decisions. Return a Promise from `confirmAction` to wait for a save, and set `pendingLabel` and `errorLabel`. For a custom footer, put `GlassDialogClose` buttons in `GlassDialogFooter` inside `#actions`, cancel first and primary last. To show brief feedback, mount `GlassToaster` and call the exported `toast`.

Check the installed version and its TypeScript declarations when an example uses an API that may have changed. Follow the documented `v-model` shape, events, and slots. When adapting examples, keep the accessible label and keyboard behavior. Samples that import icons from `lucide-vue-next` need that dependency or an icon replacement from the host project.

Run the project's existing type check or build after integration.
