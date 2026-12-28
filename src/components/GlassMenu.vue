<script setup lang="ts">
import { usePanelDark, type GlassSurface } from './upstream/glass-surface'
// Liquid Glass UI, MIT. Original grow and stretch/morph mode from glass-menu.tsx and glass-dropdown-menu.tsx.
import type { MenuData } from '@ui-sdk/core/menu'
import { Menu, MenuContent, MenuTrigger } from '@ui-sdk/vue/menu'
import { computed, provide } from 'vue'
import GlassMenuItem from './upstream/GlassMenuItem.vue'
import { PlainMenuItem } from './upstream/popup-rows'
import GlassPopupAnchor from './upstream/GlassPopupAnchor.vue'
import GlassPopupSurface from './upstream/GlassPopupSurface.vue'
import GlassPopupText from './upstream/GlassPopupText.vue'
import type { GlassTempo } from './upstream/engine'
import type { GlassMenuEntry } from './upstream/menu-types'
import { menuCardKey, menuPopupKey } from './upstream/menu-context'
import { OVER_CENTER, OVER_EDGE, surfaceCard, useGlassPopup } from './upstream/popup'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  surface?: GlassSurface
  label?: string
  items?: GlassMenuEntry[] | MenuData
  mode?: 'grow' | 'dropdown'
  over?: 'center' | 'edge'
  from?: 'top' | 'bottom'
  tempo?: GlassTempo
  side?: 'top' | 'right' | 'bottom' | 'left'
  align?: 'start' | 'center' | 'end'
  sideOffset?: number
}>(), { mode: 'grow', from: 'top', side: 'bottom' })
const emit = defineEmits<{ select: [value: string] }>()
const popup = useGlassPopup(() => ({
  surface: props.surface,
  opening: props.mode === 'grow' ? 'grow' : props.over ? 'morph' : 'stretch',
  from: props.from,
  tempo: props.tempo,
}))
provide(menuPopupKey, popup)
const panel = usePanelDark(() => props.surface)
provide(menuCardKey, computed(() => surfaceCard(panel.value)))
</script>

<template>
  <Menu v-bind="$attrs" :items="label === undefined && !$slots.anchor && !$slots.trigger ? items as MenuData : undefined">
    <slot v-if="label === undefined && !$slots.anchor && !$slots.trigger" />
    <template v-else>
      <slot v-if="$slots.anchor" name="anchor" :popup="popup" />
      <MenuTrigger v-else data-glass-host=""
        class="glass-native inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-black/10 bg-white/60 px-5 whitespace-nowrap text-neutral-900 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900 [&_svg]:size-4 [&_svg]:shrink-0"
        :class="mode === 'grow' ? 'h-12 text-[15px] font-medium' : 'h-10 text-sm font-semibold'">
        <GlassPopupAnchor :popup="popup" :menu-rows="!$slots.default && Array.isArray(items) ? items.length : 0" />
        <span class="inline-flex items-center gap-[inherit]"><slot name="trigger"><GlassPopupText v-if="over" :text="label ?? ''" /><template v-else>{{ label }}</template></slot></span>
      </MenuTrigger>
      <MenuContent data-glass-popup="" data-glass-skip="" :side="over === 'center' ? 'bottom' : side"
        :align="align ?? (mode === 'grow' ? 'start' : 'center')"
        :side-offset="sideOffset ?? (mode === 'grow' ? 8 : over ? 0 : 12)"
        class="group/glass min-w-44 rounded-3xl p-1.5 text-[15px] text-neutral-900 outline-none data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"
        :class="over && sideOffset === undefined ? (over === 'center' ? OVER_CENTER : OVER_EDGE) : ''">
        <GlassPopupSurface :popup="popup" />
        <div data-glass-list="" class="flex flex-col">
          <slot>
            <component v-for="(item, index) in (items as GlassMenuEntry[] | undefined)" :is="item.items?.length ? GlassMenuItem : PlainMenuItem" :key="item.value" :item="item" :index="index"
              @select="emit('select', $event)" />
          </slot>
        </div>
      </MenuContent>
    </template>
  </Menu>
</template>
