<script setup lang="ts">
import type { GlassSurface } from './upstream/glass-surface'
// Liquid Glass UI, MIT. Original field glass, clear droplet and shake from glass-input.tsx.
import { Field, FieldError, FieldLabel } from '@ui-sdk/vue/field'
import { Input, InputGroup, createInputController } from '@ui-sdk/vue/input'
import { computed, shallowRef, useAttrs, watch } from 'vue'
import GlassLayer from './upstream/GlassLayer.vue'
import ErrorPill from './upstream/GlassInputErrorPill.vue'
import type { GlassMaterial, GlassOptics } from './upstream/layer'
import { APART, INPUT_ERROR, INPUT_SHAKE, OPTICS, ease, fallback, now, reduced, sizes, type GlassInputSize } from './upstream/input-motion'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  surface?: GlassSurface
  label?: string; placeholder?: string; error?: string; name?: string; type?: 'text' | 'email' | 'password' | 'search';
  disabled?: boolean; required?: boolean; readOnly?: boolean; size?: GlassInputSize;
  clearable?: boolean; clearLabel?: string; shake?: boolean; material?: GlassMaterial; tint?: number; blur?: number; optics?: GlassOptics;
  inputClass?: string;
}>(), { type: 'text', size: 'md', clearable: true, clearLabel: '清空', shake: true, material: 'clear' })
const model = defineModel<string>({ required: true })
const attrs = useAttrs()
const layout = computed(() => sizes[props.size])
const glass = computed(() => ({ ...OPTICS, ...props.optics, dark: { ...OPTICS.dark, ...props.optics?.dark } }))
const out = computed(() => props.clearable && model.value !== '' && !props.disabled && !props.readOnly)
const host = shallowRef<HTMLElement>()
const field = createInputController()
const pills = shallowRef<{ key: number; content: string; leaving: boolean }[]>([])
let born = -Infinity
let nextPill = 0

function replace(content?: string) {
  if (content) born = performance.now()
  pills.value = [...pills.value.map(pill => pill.leaving ? pill : { ...pill, leaving: true }),
    ...(content ? [{ key: ++nextPill, content, leaving: false }] : [])]
}
watch(() => props.error, (error) => {
  if (!error || performance.now() - born > 150) replace(error)
}, { flush: 'post' })
const showing = computed(() => pills.value.find(pill => !pill.leaving)?.key)
watch(showing, (key, _, cleanup) => {
  if (!key) return
  const id = setTimeout(() => { pills.value = pills.value.map(pill => pill.key === key ? { ...pill, leaving: true } : pill) }, INPUT_ERROR.hideAfter)
  cleanup(() => clearTimeout(id))
})
function closePill(key: number) { pills.value = pills.value.filter(pill => pill.key !== key) }

function clear(event: MouseEvent) {
  field.clear({ reason: 'clear-press', event })
  field.focus()
}

watch([host, () => props.shake], ([element, shake], _, cleanup) => {
  const input = element?.querySelector('input')
  if (!element || !input) return
  let running: Animation | undefined
  const play = () => {
    if (!shake || reduced()) return
    if (running?.playState === 'running' && Number(running.currentTime ?? 0) < 60) return
    running?.cancel()
    running = now(element.animate(INPUT_SHAKE.x.map(x => ({ transform: 'translateX(' + x + 'px)', easing: INPUT_SHAKE.ease })), { duration: INPUT_SHAKE.ms }))
  }
  let was = input.getAttribute('aria-invalid') === 'true'
  const observer = new MutationObserver(() => {
    const invalid = input.getAttribute('aria-invalid') === 'true'
    if (invalid && !was) play()
    was = invalid
  })
  observer.observe(input, { attributes: true, attributeFilter: ['aria-invalid'] })
  const failed = () => {
    play()
    if (performance.now() - born > 100) replace(props.error || input.validationMessage)
  }
  input.addEventListener('invalid', failed)
  cleanup(() => {
    observer.disconnect()
    input.removeEventListener('invalid', failed)
    running?.cancel()
  })
}, { flush: 'post' })
</script>

<template>
  <div ref="host" class="max-w-full">
    <Field :invalid="Boolean(error)" class="glass-input-field grid max-w-full grid-cols-1 gap-2">
      <FieldLabel v-if="label" class="glass-input-label text-sm font-medium text-neutral-900 dark:text-white">{{ label }}</FieldLabel>
      <InputGroup data-glass-host="" :style="{ height: layout.h + 'px', paddingInline: layout.pad + 'px' }"
        class="group/glass relative inline-flex shrink-0 cursor-text items-center gap-2 rounded-full has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-40"
        :class="[layout.text, layout.icon, /(^|\s)!?(w-|max-w-full)/.test(String(attrs.class ?? '')) ? '' : 'w-72 max-w-full', fallback[material], attrs.class]">
        <GlassLayer :surface="surface" :material="material" :tint="tint ?? 0.74" :blur="blur ?? 3.5" :swell="false"
          :droplet="clearable ? (out ? 'apart' : 'merged') : 'none'" :optics="glass" />
        <span v-if="$slots.start" class="flex shrink-0 items-center whitespace-nowrap opacity-60 select-none"><slot name="start" /></span>
        <Input :controller="field" v-model="model" :placeholder="placeholder" :name="name" :required="required"
          :type="type" :disabled="disabled" :read-only="readOnly"
          class="glass-native glass-input-native h-full min-w-0 flex-1 bg-transparent font-medium placeholder:font-normal placeholder:text-current/50 disabled:cursor-not-allowed" :class="inputClass" />
        <span v-if="$slots.end" class="flex shrink-0 items-center whitespace-nowrap opacity-60 select-none"><slot name="end" /></span>
        <template v-if="clearable">
          <span aria-hidden="true" class="-ml-2 shrink-0 transition-[width] duration-300" :class="ease" :style="{ width: (out ? layout.h * APART - layout.pad / 2 : 0) + 'px' }" />
          <button type="button" data-glass-drop="" :aria-label="clearLabel" :aria-hidden="!out || undefined" :tabindex="out ? 0 : -1" @click="clear"
            :style="{ width: layout.h + 'px', height: layout.h + 'px' }"
            class="glass-native absolute top-1/2 -translate-y-1/2 grid cursor-pointer place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF]"
            :class="[material === 'clear' ? '-right-px' : 'right-0', out ? '' : 'pointer-events-none']">
            <span aria-hidden="true" class="grid place-items-center transition-[opacity,scale,filter]"
              :class="[ease, out ? 'scale-100 opacity-70 blur-none delay-150 duration-300' : 'scale-[.4] opacity-0 blur-[6px] duration-150 motion-reduce:scale-100 motion-reduce:blur-none']">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" /></svg>
            </span>
          </button>
        </template>
      </InputGroup>
      <FieldError class="sr-only">{{ error }}</FieldError>
      <div class="relative h-0">
        <div aria-hidden="true" class="pointer-events-none absolute inset-x-0 top-1 z-10 grid justify-items-center">
          <ErrorPill v-for="pill in pills" :key="pill.key" :content="pill.content" :leaving="pill.leaving" @gone="closePill(pill.key)" />
        </div>
      </div>
    </Field>
  </div>
</template>

<style scoped>
.glass-input-field { --glass-input-focus: #176cca; --glass-input-autofill-ink: #171717; }
.dark .glass-input-field { --glass-input-focus: #8bbfff; --glass-input-autofill-ink: #fff; }
[data-glass-tone='light'] > .glass-input-native { --glass-input-autofill-ink: #171717; }
[data-glass-tone='dark'] > .glass-input-native { --glass-input-autofill-ink: #fff; }

.glass-input-native { outline: none; }
.glass-input-native:is(:autofill, :-webkit-autofill) {
  background-clip: text;
  -webkit-text-fill-color: var(--glass-input-autofill-ink);
}
.glass-input-native:focus { caret-color: var(--glass-input-focus); }
.glass-input-field:has(.glass-input-native:focus) .glass-input-label { color: var(--glass-input-focus); }
</style>
