<script setup lang="ts">
// Liquid Glass UI, MIT. Based on upstream glass-select.tsx at 476bd84.
import { Select, SelectContent, SelectItem, SelectLabel, SelectList, SelectTrigger, SelectValue } from '@ui-sdk/vue/select'
import GlassPopupAnchor from './upstream/GlassPopupAnchor.vue'
import GlassPopupSurface from './upstream/GlassPopupSurface.vue'
import type { GlassTempo } from './upstream/engine'
import { useGlassPopup } from './upstream/popup'

const props = defineProps<{
  label: string; options: { value: string; label: string; disabled?: boolean }[]; placeholder?: string;
  name?: string; disabled?: boolean; required?: boolean; tempo?: GlassTempo;
}>()
const model = defineModel<string | null>({ required: true })
const popup = useGlassPopup(() => ({ matchWidth: true, tempo: props.tempo }))
</script>

<template>
  <Select :value="model" :placeholder="placeholder" :disabled="disabled" :name="name" :required="required"
    @value-change="model = typeof $event === 'string' ? $event : null">
    <div class="flex w-64 max-w-full flex-col gap-2">
      <SelectLabel class="text-sm font-medium text-neutral-900 dark:text-white">{{ label }}</SelectLabel>
      <SelectTrigger data-glass-host=""
        class="glass-native flex h-12 w-full cursor-pointer items-center justify-between rounded-full border border-black/10 bg-white/60 pr-4 pl-5 text-[15px] font-medium text-neutral-900 outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900">
        <GlassPopupAnchor :popup="popup" />
        <SelectValue />
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="size-4 shrink-0 opacity-60"><path d="m6 9 6 6 6-6" /></svg>
      </SelectTrigger>
    </div>
    <SelectContent data-glass-popup="" data-glass-skip="" :side-offset="12"
      class="rounded-3xl p-1.5 text-[15px] text-neutral-900 outline-none data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900">
      <GlassPopupSurface :popup="popup" />
      <SelectList class="max-h-72 overflow-y-auto rounded-[18px] outline-none">
        <SelectItem v-for="(option, index) in options" :key="option.value" :value="option.value" :disabled="option.disabled"
          :style="{ '--glass-i': index }"
          class="relative flex h-10 cursor-pointer items-center rounded-2xl px-3.5 font-medium outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 data-[highlighted]:bg-black/8 data-[selected]:font-semibold dark:data-[highlighted]:bg-white/12">
          {{ option.label }}
        </SelectItem>
      </SelectList>
    </SelectContent>
  </Select>
</template>
