<script setup lang="ts">
// Liquid Glass radio group. Semantics, roving focus and form submission come from the
// radio primitive; the glass only draws.
import { RadioGroup } from '@ui-sdk/vue/radio'
import { computed, provide, useId, useTemplateRef } from 'vue'
import GlassRadio from './GlassRadio.vue'
import { glassRadioKey, type GlassRadioSize } from './radio-context'

export type GlassRadioOption = {
  value: string
  label: string
  description?: string
  disabled?: boolean
}

const props = withDefaults(defineProps<{
  options?: readonly GlassRadioOption[]
  label?: string
  name?: string
  orientation?: 'horizontal' | 'vertical'
  size?: GlassRadioSize
  theme?: 'light' | 'dark'
  color?: string
  disabled?: boolean
  required?: boolean
  loop?: boolean
  swell?: number
}>(), { orientation: 'vertical', size: 'md', loop: true, swell: 1.18 })

const model = defineModel<string | null>({ required: true })

provide(glassRadioKey, {
  model,
  size: computed(() => props.size),
  theme: computed(() => props.theme),
  color: computed(() => props.color),
  disabled: computed(() => props.disabled ?? false),
  swell: computed(() => props.swell),
})

const labelId = useId()
const root = useTemplateRef<HTMLElement>('root')

// The primitive moves with the arrow keys; Home / End are added here.
function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Home' && event.key !== 'End') return
  const items = Array.from(root.value?.querySelectorAll<HTMLButtonElement>('[role="radio"]') ?? [])
    .filter((el) => !el.disabled && el.getAttribute('aria-disabled') !== 'true')
  const target = event.key === 'Home' ? items[0] : items.at(-1)
  if (!target) return
  event.preventDefault()
  target.focus()
  target.click()
}
</script>

<template>
  <div ref="root" :data-theme="theme" class="inline-flex flex-col gap-2" @keydown="onKeydown">
    <span v-if="label" :id="labelId" class="text-[12px] font-medium text-neutral-600 dark:text-neutral-400">{{ label }}</span>
    <RadioGroup :value="model" :disabled="disabled" :required="required" :name="name" :loop="loop"
      :aria-labelledby="label ? labelId : undefined"
      :aria-orientation="orientation" :data-orientation="orientation"
      class="flex data-[orientation=horizontal]:flex-row data-[orientation=horizontal]:flex-wrap data-[orientation=horizontal]:items-start data-[orientation=horizontal]:gap-x-6 data-[orientation=horizontal]:gap-y-3 data-[orientation=vertical]:flex-col data-[orientation=vertical]:gap-3"
      @update:value="model = $event ?? null">
      <GlassRadio v-for="option in options ?? []" :key="option.value" :value="option.value"
        :label="option.label" :description="option.description" :disabled="option.disabled" />
      <slot />
    </RadioGroup>
  </div>
</template>
