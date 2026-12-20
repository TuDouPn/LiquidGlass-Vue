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

Read the [documentation index](https://www.shenduzhiyou.com/llms.txt). Follow the Markdown link for each component you need. Its documentation contains the intended use, API, accessibility notes, and Vue examples.

- Use `GlassButton` for a direct action, `GlassActionButton` for asynchronous progress, or `GlassSlideToConfirm` for deliberate confirmation.
- Use `GlassProgress` for read-only task progress. Supply `label` or an accessible name via `aria-label` or `aria-labelledby`. Bind `:value` and `:max` (default 100) in matching units. Omit `value` while the total is unknown. Set `shape="semicircle"` for a semicircular track with a centered percentage. The default shape is `linear`. Set `:liquid-intensity` from 0 to 2 for ripple amplitude, `:tint` from 0 to 1 for fill opacity (default 0.54), and `:refraction` from 0 to 4 for background bending (default 3.2, requires WebGL2). Use `GlassSlider` for an editable value.
- Use `GlassTabBar` for bottom navigation. Bind the active destination with `v-model`. Set `inline` and pass a `scrollTarget` inside a scrolling preview. Use `mode="both"`, `mode="icon"`, `mode="text"`, or `:mode="{ expanded: 'both', collapsed: 'text' }"`. Keep a label on every item, including icon-only destinations.
- Use `GlassTabs` to switch views and `GlassSelect` to choose a value from known options.
- Use `GlassInput` for a form field or `GlassSearch` for results grouped by category.
- Use `GlassSwipeList` for rows with swipe actions. Keep item IDs stable and remove an item in the parent's `@action` handler to trigger its exit. Set `exit-animation` to `particles` (default), `slide`, `scale`, `fold`, or `liquid`. Keep the list mounted when clearing the last item.
- Use `GlassSheet` for a bottom sheet with independently scrollable content and optional pinned actions in `#footer`. Provide a `title`, bind visibility with `v-model`, and optionally bind `v-model:snap` to a height fraction from `snapPoints` (for example, `0.6`). The handle controls height. Use `tempo="quick"` for 2× speed or set `speed` to a multiplier from 0.5 to 3. Set `:show-close="false"` to hide the default close button. If `dismissible` is also false, provide a keyboard-accessible close action.
- Use `GlassDialog` for modal decisions. To show brief feedback, mount `GlassToaster` and call the exported `toast`.

Check the installed version and its TypeScript declarations when an example uses an API that may have changed. Follow the documented `v-model` shape, events, and slots. When adapting examples, keep the accessible label and keyboard behavior. Samples that import icons from `lucide-vue-next` need that dependency or an icon replacement from the host project.

Run the project's existing type check or build after integration.
