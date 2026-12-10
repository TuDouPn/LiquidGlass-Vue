<script setup lang="ts">
// Liquid Glass UI, MIT. Date and time segment composition for the original reels.
import { DateInput, DateInputSegment, createDateInputController, type DateInputSegmentData, type DateMatchers } from '@ui-sdk/vue/date-input'
import { TimeInput, TimeInputSegment, createTimeInputController } from '@ui-sdk/vue/time-input'
import { computed, markRaw, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import GlassReelRow from './upstream/GlassReelRow.vue'
import GlassReelColumn from './upstream/GlassReelColumn.vue'
import { DATE_REEL, Reels, compose, nowValue, onPageLang, type GlassDateReelMode } from './upstream/date-reel'

const props = withDefaults(defineProps<{
  label?: string; mode?: GlassDateReelMode; min?: string; max?: string; startYear?: number; endYear?: number;
  locale?: string; hourCycle?: 12 | 24; minuteStep?: 1 | 5 | 10 | 15 | 30; intro?: boolean; unavailable?: DateMatchers;
  name?: string; form?: string; disabled?: boolean; readOnly?: boolean; required?: boolean; defaultValue?: string | null;
}>(), { label: '选择日期', mode: 'datetime', minuteStep: 1, intro: true })
const model = defineModel<string | null>()
const root = shallowRef<HTMLDivElement>()
const ctl = computed(() => props.mode === 'time' ? createTimeInputController() : createDateInputController())
const reels = markRaw(new Reels())
const language = ref('en-US')
const names = computed(() => props.locale ?? language.value)
const start = model.value === undefined && props.defaultValue === undefined ? nowValue(props.mode, props.minuteStep) : props.defaultValue
const introState = ref<'wait' | 'play' | 'done'>(props.intro ? 'wait' : 'done')
const height = 2 * DATE_REEL.radius * DATE_REEL.row
const years = computed<[number, number]>(() => {
  const year = new Date().getFullYear()
  return [props.startYear ?? (Number(props.min?.slice(0, 4)) || year - 100), props.endYear ?? (Number(props.max?.slice(0, 4)) || year + 20)]
})
const bounds = computed(() => ({
  min: props.min ?? (props.mode !== 'time' && props.startYear ? props.startYear + '-01-01' : undefined),
  max: props.max ?? (props.mode !== 'time' && props.endYear ? props.endYear + '-12-31' : undefined),
}))

let stop: (() => void) | undefined
onMounted(() => {
  const readLanguage = () => { language.value = document.documentElement.lang || navigator.language }
  readLanguage()
  const stopLanguage = onPageLang(readLanguage)
  const media = window.matchMedia('(prefers-reduced-motion: reduce)')
  const read = () => { reels.reduced = media.matches }
  read()
  media.addEventListener('change', read)
  stop = () => {
    stopLanguage()
    media.removeEventListener('change', read)
    reels.stop()
  }
})
onUnmounted(() => stop?.())

watch(root, (el, _, cleanup) => {
  if (!el || introState.value !== 'wait') return
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        io.disconnect()
        let order = 0
        for (const reel of reels.reels.values()) {
          const { spec } = reel
          const to = reel.target
          let from = to - DATE_REEL.intro - order
          if (!spec.cyclic && from < 0) from = to + DATE_REEL.intro + order < spec.count ? to + DATE_REEL.intro + order : to === 0 ? Math.min(spec.count - 1, 1) : 0
          reel.pos = from
          reel.motion = 'glide'
          reel.rate = DATE_REEL.friction
          reel.wait = order * DATE_REEL.stagger + DATE_REEL.reveal.turn
          reel.commit = false
          reels.draw(reel)
          order++
        }
        introState.value = 'play'
        reels.wake()
      },
      { threshold: 0.5 },
    )
    io.observe(el)
    cleanup(() => io.disconnect())

}, { flush: 'post' })

function bind(segments: DateInputSegmentData[]) {
  reels.commit = (type, v) => ctl.value.setValue(compose(segments, props.mode, { [type]: v }))
}
</script>

<template>
  <div ref="root" :data-reel-intro="introState === 'wait' ? '' : undefined" class="relative inline-flex select-none">
    <component :is="mode === 'time' ? TimeInput : DateInput" :controller="ctl" :model-value="model"
      @update:model-value="model = $event" :default-value="start" v-bind="bounds"
      :locale="names" :hour-cycle="hourCycle" :disabled="disabled" :read-only="readOnly" :required="required"
      :name="name" :form="form" :aria-label="label"
      :granularity="mode === 'date' ? 'day' : 'minute'" :unavailable="mode === 'time' ? undefined : unavailable" class="relative isolate flex">
      <template #default="{ state }">
        <GlassReelRow :reels="reels" :segments="state.segments" :height="height" @segments="bind">
          <GlassReelColumn v-for="(segment, index) in state.segments.filter((segment: DateInputSegmentData) => segment.editable)"
            :key="segment.type" :segment="segment" :disabled="state.disabled" :read-only="state.readOnly" :order="index"
            :reels="reels" :locale="names" :step="minuteStep" :years="years" :mode="mode" :ctl="ctl" :height="height"
            :playing="introState === 'play'" />
          <component v-for="segment in state.segments.filter((segment: DateInputSegmentData) => !segment.editable)" :key="segment.key"
            :is="mode === 'time' ? TimeInputSegment : DateInputSegment" :segment="segment" class="hidden" />
        </GlassReelRow>
      </template>
    </component>
  </div>
</template>
