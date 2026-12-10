<script setup lang="ts">
// Liquid Glass UI, MIT. Original submenu surface and motion from glass-menu.tsx.
import { MenuItem, MenuSub, MenuSubContent, MenuSubTrigger } from '@ui-sdk/vue/menu'
import GlassCard from '../GlassCard.vue'
import { SURFACE_CARD } from './popup'
import type { GlassMenuEntry } from './menu-types'

defineProps<{ item: GlassMenuEntry; index?: number }>()
const emit = defineEmits<{ select: [value: string] }>()
const row = 'relative flex h-10 cursor-pointer items-center gap-2.5 rounded-2xl px-3.5 font-medium whitespace-nowrap outline-none select-none data-[disabled]:cursor-not-allowed data-[highlighted]:bg-current/10 [&_svg]:size-4 [&_svg]:shrink-0'
const surface = 'min-w-44 rounded-3xl p-1.5 text-[15px] text-neutral-900 outline-none data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900'
const motion = 'overflow-visible! origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-[ending-style]:duration-100 data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 data-[starting-style]:scale-[0.97] data-[starting-style]:opacity-0 motion-reduce:scale-100! data-[glass-tone=dark]:[&_[data-destructive]]:text-red-400'
</script>

<template>
  <MenuSub v-if="item.items?.length">
    <MenuSubTrigger data-glass-item="" :disabled="item.disabled" :style="{ '--glass-i': index ?? 0 }"
      class="data-[open]:bg-current/10" :class="row">
      {{ item.label }}
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
        class="ml-auto opacity-50 rtl:-scale-x-100"><path d="M9 6l6 6-6 6" /></svg>
    </MenuSubTrigger>
    <MenuSubContent data-glass-skip="" :side-offset="14" :align-offset="-6">
      <template #render="{ props: contentProps, children }">
        <GlassCard v-bind="contentProps" :tint="SURFACE_CARD.tint" :blur="SURFACE_CARD.blur"
          :optics="SURFACE_CARD.optics" :class="[surface, motion]"><component :is="children" /></GlassCard>
      </template>
      <div class="flex flex-col">
        <GlassMenuItem v-for="(child, index) in item.items" :key="child.value" :item="child" :index="index" @select="emit('select', $event)" />
      </div>
    </MenuSubContent>
  </MenuSub>
  <MenuItem v-else :disabled="item.disabled" :data-destructive="item.destructive ? '' : undefined" :style="{ '--glass-i': index ?? 0 }"
    :on-select="() => emit('select', item.value)" :class="row"
    class="data-[destructive]:text-red-600 group-data-[glass-tone=dark]/glass:data-[destructive]:text-red-400">
    {{ item.label }}
  </MenuItem>
</template>
