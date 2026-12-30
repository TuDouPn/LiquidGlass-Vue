<script setup lang="ts">
import type { GlassSurface } from './upstream/glass-surface'
// Liquid Glass UI, MIT. Original field glass, clear droplet and shake from glass-input.tsx.
import { Field, FieldError, FieldLabel, type ValidityKey } from '@ui-sdk/vue/field'
import { Input, InputGroup, createInputController } from '@ui-sdk/vue/input'
import { computed, shallowRef, useAttrs, watch, type InputHTMLAttributes } from 'vue'
import GlassLayer from './upstream/GlassLayer.vue'
import ErrorPill from './upstream/GlassInputErrorPill.vue'
import type { GlassMaterial, GlassOptics } from './upstream/layer'
import { APART, INPUT_ERROR, INPUT_SHAKE, OPTICS, ease, fallback, now, reduced, sizes, type GlassInputSize } from './upstream/input-motion'

defineOptions({ inheritAttrs: false })
export type GlassInputErrorMessages = Partial<Record<ValidityKey, string>>
// Type native attributes and listeners without declaring them as runtime props.
// They need to stay in $attrs so Vue can forward additions and removals.
// Avoid expanding Vue's large autocomplete union in defineProps.
type NativeAttrs = Omit<InputHTMLAttributes, 'size' | 'value' | 'autocomplete'> & {
  autocomplete?: string
  [attribute: `data-${string}`]: unknown
}
interface Props extends /* @vue-ignore */ NativeAttrs {
  surface?: GlassSurface
  label?: string; placeholder?: string; error?: string; name?: string; type?: 'text' | 'email' | 'password' | 'search' | 'tel' | 'url';
  disabled?: boolean; required?: boolean; readOnly?: boolean; readonly?: boolean; size?: GlassInputSize;
  clearable?: boolean; clearLabel?: string; shake?: boolean; material?: GlassMaterial; tint?: number; blur?: number; optics?: GlassOptics;
  inputClass?: string;
  errorMessages?: GlassInputErrorMessages
  errorHideAfter?: number
  errorClass?: string
}
const props = withDefaults(defineProps<Props>(), { type: 'text', size: 'md', clearable: true, clearLabel: '清空', shake: true, material: 'clear' })
const emit = defineEmits<{ errorShownChange: [shown: boolean] }>()
const model = defineModel<string>({ required: true })
const attrs = useAttrs()
function nativeAttrs() {
  // The class sizes the glass. The SDK prioritizes value over modelValue,
  // so keep value ownership and the clear button's controller local.
  const { class: _class, value, defaultValue, 'default-value': _defaultValue, controller, ...native } = attrs
  return native
}
const isReadOnly = computed(() => props.readOnly || props.readonly)
const layout = computed(() => sizes[props.size])
const glass = computed(() => ({ ...OPTICS, ...props.optics, dark: { ...OPTICS.dark, ...props.optics?.dark } }))
const out = computed(() => props.clearable && model.value !== '' && !props.disabled && !isReadOnly.value)
const dropSpace = computed(() => out.value ? layout.value.h * APART : 0)
const host = shallowRef<HTMLElement>()
const field = createInputController()
// Native validation stays quiet until the first failed check. Keep the
// accessible message independent of the animated pill and its timeout.
const nativeError = shallowRef('')
const message = computed(() => props.error || nativeError.value)
function validate(input: HTMLInputElement) {
  if (props.error || !input.willValidate || input.validity.valid) {
    nativeError.value = ''
    return
  }
  const messages = props.errorMessages
  const match = messages && (Object.keys(messages) as ValidityKey[]).find(key => messages[key] && input.validity[key] === true)
  nativeError.value = (match && messages[match]) || input.validationMessage
}
// Only track corrections and resets while a native error is outstanding.
// A model write or a constraint change need not fire a DOM input event.
watch(() => !!nativeError.value, (active, _, cleanup) => {
  if (!active) return
  const input = host.value?.querySelector<HTMLInputElement>('input.glass-input-native')
  if (!input) return
  let checkedValue: string | undefined
  const refresh = () => {
    checkedValue = input.value
    validate(input)
  }
  // A native edit also writes v-model. Read validity only once for that
  // edit, but still handle programmatic changes and parent normalization.
  const stopModel = watch(model, () => {
    if (input.value !== checkedValue) validate(input)
    checkedValue = undefined
  }, { flush: 'post' })
  const stop = watch(() => [
    props.error, props.type, props.required, props.disabled, isReadOnly.value,
    attrs.pattern, attrs.minlength, attrs.maxlength, attrs.multiple, { ...props.errorMessages },
  ], () => validate(input), { flush: 'post' })
  const reset = (event: Event) => {
    if (event.target === input.form) {
      queueMicrotask(() => { if (!event.defaultPrevented) nativeError.value = '' })
    }
  }
  input.addEventListener('input', refresh)
  input.ownerDocument.addEventListener('reset', reset, true)
  cleanup(() => {
    stop()
    stopModel()
    input.removeEventListener('input', refresh)
    input.ownerDocument.removeEventListener('reset', reset, true)
  })
})
const pills = shallowRef<{ key: number; content: string; leaving: boolean }[]>([])
const showing = computed(() => pills.value.find(pill => !pill.leaving))
let nextPill = 0

function replace(content?: string) {
  const active = showing.value
  if (active) {
    // Browser messages can change on every keystroke. Keep the same DOM
    // node and restart only its timeout, not the blur and spring animations.
    const next = content ? { ...active, content } : { ...active, leaving: true }
    pills.value = pills.value.map(pill => pill === active ? next : pill)
  } else if (content) {
    pills.value = [...pills.value, { key: ++nextPill, content, leaving: false }]
  }
}
// Queue the visual pill with the Field update rather than triggering
// another render after its accessible description has been patched.
watch([host, message], ([element, text]) => {
  if (element) replace(text)
})
watch(() => !!showing.value, shown => emit('errorShownChange', shown))
watch([showing, () => props.errorHideAfter], ([pill, duration], _, cleanup) => {
  if (!pill || duration === 0) return
  const delay = duration != null && Number.isFinite(duration) && duration > 0 ? duration : INPUT_ERROR.hideAfter
  const id = setTimeout(() => replace(), delay)
  cleanup(() => clearTimeout(id))
})
function closePill(key: number) { pills.value = pills.value.filter(pill => pill.key !== key) }

function clear(event: MouseEvent) {
  field.clear({ reason: 'clear-press', event })
  field.focus()
}

watch([host, () => props.shake], ([element, shake], _, cleanup) => {
  const input = element?.querySelector<HTMLInputElement>('input.glass-input-native')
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
    const before = message.value
    validate(input)
    // Mark this transition as handled. A slow Field update must not
    // restart the same shake when its aria-invalid mutation arrives.
    if (message.value) was = true
    // A repeated submit must bring back an already timed-out message.
    if (message.value === before) replace(message.value)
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
    <Field :invalid="message ? true : undefined" class="glass-input-field grid max-w-full grid-cols-1 gap-2">
      <FieldLabel v-if="label" class="glass-input-label text-sm font-medium text-neutral-900 dark:text-white">
        <!-- The SDK only discovers a custom control ID after mount. Link it during SSR too. -->
        <template v-if="attrs.id" #render="{ props: labelProps }">
          <label v-bind="labelProps" :for="String(attrs.id)">{{ label }}</label>
        </template>
        {{ label }}
      </FieldLabel>
      <InputGroup data-glass-host="" :data-glass-input="material"
        :style="{ height: layout.h + 'px', paddingInline: layout.pad + 'px', '--glass-input-drop': dropSpace + 'px' }"
        class="group/glass relative inline-flex shrink-0 cursor-text items-center gap-2 rounded-full has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-40"
        :class="[layout.text, layout.icon, /(^|\s)!?(w-|max-w-full)/.test(String(attrs.class ?? '')) ? '' : 'w-72 max-w-full', fallback[material], attrs.class]">
        <GlassLayer :surface="surface" :material="material" :tint="tint ?? 0.74" :blur="blur ?? 3.5" :swell="false"
          :droplet="clearable ? (out ? 'apart' : 'merged') : 'none'" :optics="glass" />
        <span v-if="$slots.start" class="flex shrink-0 items-center whitespace-nowrap opacity-60 select-none"><slot name="start" /></span>
        <Input v-bind="nativeAttrs()" :controller="field" v-model="model" :placeholder="placeholder" :name="name" :required="required"
          :type="type" :disabled="disabled" :read-only="isReadOnly"
          class="glass-native glass-input-native h-full min-w-0 flex-1 bg-transparent font-medium placeholder:font-normal placeholder:text-current/50 disabled:cursor-not-allowed" :class="inputClass" />
        <span v-if="$slots.end" class="flex shrink-0 items-center whitespace-nowrap opacity-60 select-none"><slot name="end" /></span>
        <template v-if="clearable">
          <span aria-hidden="true" class="-ml-2 shrink-0 transition-[width] duration-300" :class="ease" :style="{ width: (out ? dropSpace - layout.pad / 2 : 0) + 'px' }" />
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
      <FieldError class="sr-only">{{ message }}</FieldError>
      <div class="relative h-0">
        <div aria-hidden="true" class="pointer-events-none absolute inset-x-0 top-1 z-10 grid justify-items-center">
          <ErrorPill v-for="pill in pills" :key="pill.key" :class="errorClass" :content="pill.content" :leaving="pill.leaving" @gone="closePill(pill.key)" />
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
/* Keep native autofill in forced-colors mode or without :has(). Paint the
   field, including its icons, but leave the detached clear button alone. */
@supports selector(:has(> input)) {
  @media (forced-colors: none) {
    [data-glass-input][data-glass-tone="light"] { --fill-scheme: light; }
    [data-glass-input][data-glass-tone="dark"] {
      --fill-scheme: dark;
      --fill-bg: rgb(100 166 255 / 20%);
      --fill-ring: rgb(162 204 255 / 48%);
    }
    [data-glass-input="tinted"][data-glass-tone="dark"] { --fill-bg: rgb(8 43 100 / 38%); }
    [data-glass-input="tinted"][data-glass-tone="light"] { --fill-bg: rgb(182 215 255 / 24%); }
    [data-glass-input][data-glass-ready] { --fill-end: var(--glass-input-drop); }
    /* Until a custom tint has been sampled, keep the browser's own color pair. */
    [data-glass-input="clear"], [data-glass-input="tinted"][data-glass-ready] {
      & > .glass-input-native:is(:autofill, :-webkit-autofill) {
        background-clip: text;
        color-scheme: var(--fill-scheme, inherit);
        -webkit-text-fill-color: var(--glass-input-autofill-ink);
      }
      &:has(> .glass-input-native:is(:autofill, :-webkit-autofill):not(:invalid, [aria-invalid="true"]))::after {
        content: "";
        position: absolute;
        inset: 0 var(--fill-end, 0px) 0 0;
        border-radius: inherit;
        pointer-events: none;
        z-index: -1;
        background: var(--fill-bg, rgb(44 126 246 / 11.5%));
        box-shadow: inset 0 0 0 2px var(--fill-ring, rgb(66 107 157 / 32%));
      }
    }
  }
}
.glass-input-native:focus { caret-color: var(--glass-input-focus); }
.glass-input-field:has(.glass-input-native:focus) .glass-input-label { color: var(--glass-input-focus); }
</style>
