<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { Pause, Play, Volume2, VolumeX } from 'lucide-vue-next'
import { GlassActionButton, GlassButton, GlassButtonGroup, GlassCard, GlassCheckbox, GlassThinkingOrbs, GlassSlider, GlassSwitch, GlassTabs } from '../components'
import { t } from './locale'
import GlassMark from './GlassMark.vue'
import { heroCovered } from './brand-intro'
import { prepareFrostedButtons } from '../components/upstream/engine'

const track = ref<HTMLElement>()
const grid = ref<HTMLElement>()
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const animateColors = ref(!reducedMotion.matches)
function updateMotion() {
  animateColors.value = !reducedMotion.matches
}
const staticLayout = matchMedia('(max-width: 760px), (pointer: coarse), (prefers-reduced-motion: reduce), (max-height: 590px)')
const isStatic = ref(staticLayout.matches)
const mountedCount = ref(0)
const settled = ref(isStatic.value)
const notifications = ref(true)
const playing = ref(false)
const phase = ref(0)
const phases = [
  ['thinking', '正在思考…', 'Thinking…'],
  ['searching', '检索资料…', 'Searching…'],
  ['working', '执行任务…', 'Working…'],
  ['writing', '撰写回复…', 'Writing…'],
] as const
const volume = ref(68)
const period = ref<string | null>('day')
const checked = ref(true)
const names = ['Switch', 'Tabs', 'Button', 'Checkbox', 'Card', 'Slider', 'Action Button', 'Button Group', 'Thinking orbs']
const save = () => new Promise<void>(resolve => setTimeout(resolve, 650))
let cleanup: (() => void) | undefined

function ease(n: number) {
  const x = Math.max(0, Math.min(1, n))
  return x * x * (3 - 2 * x)
}

onMounted(() => {
  const section = track.value!
  const stage = grid.value!
  const emblem = section.querySelector<HTMLElement>('.emblem')!
  let frame = 0
  let visible = false
  let lastProgress = -1
  let length = 1, width = 0, height = 0
  let cards: { node: HTMLElement; x: number; y: number }[] = []

  function draw() {
    frame = 0
    if (isStatic.value) return
    const p = Math.max(0, Math.min(1, scrollY / length))
    if (p === lastProgress || (p >= .9 && lastProgress >= .9)) return
    lastProgress = p
    const align = ease((p - .62) / .28)
    const orbit = 1 - align
    settled.value = align === 1
    emblem.style.setProperty('--turn', (p * 320 - 55) + 'deg')
    emblem.style.setProperty('--mark', String(orbit))
    cards.forEach(({ node, x, y }, i) => {
      if (settled.value) {
        node.removeAttribute('style')
        return
      }
      // Compress the far half of the ellipse and bring the near cards into focus.
      const angle = (i / cards.length + p * .91 - .25) * Math.PI * 2
      const sin = Math.sin(angle), cos = Math.cos(angle)
      const depth = (1 + sin) / 2
      const dx = width * .39 * cos
      const dy = height * .37 * sin
      const scale = .52 + depth * .44
      node.style.transform = `translate3d(${(dx - x) * orbit}px,${(dy - y) * orbit}px,0) perspective(850px) rotateY(${Math.cos(angle) * -22 * orbit}deg) rotateZ(${Math.sin(angle * 2) * 4 * orbit}deg) scale(${align + scale * orbit})`
      node.style.opacity = String(align + (.52 + depth * .48) * orbit)
      node.style.zIndex = String(Math.round(depth * 12))
      const blur = Math.round((1 - depth) ** 2 * 8 * orbit) / 5
      node.style.filter = blur ? `blur(${blur}px)` : 'none'
    })
  }

  function schedule() {
    if (visible && !frame) frame = requestAnimationFrame(draw)
  }

  function measure() {
    if (isStatic.value) return
    lastProgress = -1
    const top = section.getBoundingClientRect().top + scrollY
    const pin = section.querySelector<HTMLElement>('.pin')!
    // Sticky offsetTop changes as the visitor scrolls. Measure the fixed CSS inset instead.
    length = Math.max(1, top + section.offsetHeight - pin.offsetHeight - parseFloat(getComputedStyle(pin).top))
    width = stage.clientWidth
    height = stage.clientHeight
    cards = Array.from(stage.children as HTMLCollectionOf<HTMLElement>)
      .filter(node => node.offsetWidth)
      .map(node => ({ node, x: node.offsetLeft + node.offsetWidth / 2 - width / 2,
        y: node.offsetTop + node.offsetHeight / 2 - height / 2 }))
    cancelAnimationFrame(frame)
    draw()
  }

  // Use idle time after the opening animation. A fast scroll always wins:
  // mount the remaining tiles immediately when the section comes into range.
  let idle = 0
  function mountAll() {
    if (idle) cancelIdleCallback(idle)
    idle = 0
    mountedCount.value = names.length
  }
  function prepareBatch() {
    idle = 0
    if (heroCovered.value) return
    if (mountedCount.value === names.length) return
    if (!mountedCount.value) prepareFrostedButtons()
    mountedCount.value = Math.min(names.length, mountedCount.value + 3)
    if (mountedCount.value < names.length) idle = requestIdleCallback(prepareBatch)
  }
  watch(heroCovered, covered => {
    if (typeof requestIdleCallback !== 'function') mountAll()
    else if (!covered && !idle) idle = requestIdleCallback(prepareBatch)
  }, { immediate: true })

  const resize = new ResizeObserver(measure)
  const observer = new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].isIntersecting
    if (visible) {
      mountAll()
      if (!isStatic.value) measure()
    }
  }, { rootMargin: '0px 0px -1px' })
  function stopOrbit() {
    cancelAnimationFrame(frame)
    frame = 0
    observer.disconnect()
    resize.disconnect()
    window.removeEventListener('scroll', schedule)
  }
  function updateLayout() {
    isStatic.value = staticLayout.matches
    if (isStatic.value) {
      stopOrbit()
      settled.value = true
      observer.observe(section)
      for (const { node } of cards) node.removeAttribute('style')
      return
    }
    resize.observe(stage)
    resize.observe(section)
    observer.observe(section)
    window.addEventListener('scroll', schedule, { passive: true })
  }
  updateLayout()
  reducedMotion.addEventListener('change', updateMotion)
  staticLayout.addEventListener('change', updateLayout)
  cleanup = () => {
    reducedMotion.removeEventListener('change', updateMotion)
    staticLayout.removeEventListener('change', updateLayout)
    stopOrbit()
    if (idle) cancelIdleCallback(idle)
  }
})
onUnmounted(() => cleanup?.())
</script>

<template>
  <section ref="track" class="orbit-track" :class="{ 'is-static': isStatic }" aria-labelledby="orbit-heading">
    <div class="pin">
      <h2 id="orbit-heading">{{ settled ? t('动手试试。', 'Try them out.') : t('每个组件，都在流动。', 'Every component in motion.') }}</h2>
      <div class="scene">
        <div v-show="!isStatic" class="emblem" aria-hidden="true">
          <GlassMark class="orb" />
        </div>
        <div ref="grid" class="tiles" data-glass-share-layout data-glass-scroll="settled" :inert="!settled">
          <div v-for="(name, i) in names" :key="i" class="tile">
            <small>{{ name }}</small>
            <template v-if="i < mountedCount">
              <GlassSwitch v-if="i === 0" v-model="notifications" :label="t('通知', 'Alerts')" />
              <GlassTabs v-else-if="i === 1" v-model="period" :label="t('周期', 'Period')"
                :options="[{ value: 'day', label: t('日', 'Day') }, { value: 'week', label: t('周', 'Week') }]" />
              <GlassButton v-else-if="i === 2" :aria-pressed="playing" @click="playing = !playing">
                <template #icon><component :is="playing ? Pause : Play" /></template>{{ playing ? t('暂停', 'Pause') : t('播放', 'Play') }}
              </GlassButton>
              <GlassCheckbox v-else-if="i === 3" v-model="checked" :label="t('已完成', 'Done')" />
              <template v-else-if="i === 4">
                <div class="card-colors" aria-hidden="true">
                  <div class="color-band"><span></span><span></span></div>
                  <div class="color-band"><span></span><span></span></div>
                </div>
                <GlassCard surface="frosted" class="volume-card rounded-[20px]" :live="animateColors">
                  <component :is="volume ? Volume2 : VolumeX" :size="24" aria-hidden="true" />
                  <div>{{ t('音量', 'Volume') }}<strong>{{ volume }}%</strong></div>
                </GlassCard>
              </template>
              <div v-else-if="i === 5" class="range"><GlassSlider v-model="volume" :label="t('音量', 'Volume')" roll-value /></div>
              <GlassActionButton v-else-if="i === 6" :label="t('保存', 'Save')" :action="save" :pending-label="t('保存中', 'Saving')" :success-label="t('已保存', 'Saved')" />
              <GlassButtonGroup v-else-if="i === 7" :label="t('调整音量', 'Adjust volume')"
                :options="[{ value: '-10', label: '−10' }, { value: '10', label: '+10' }]"
                @select="volume = Math.max(0, Math.min(100, volume + Number($event)))" />
              <button v-else class="orb-toggle" :aria-label="t('切换思考球状态', 'Change orb state')" @click="phase = (phase + 1) % phases.length">
                <GlassThinkingOrbs :state="phases[phase][0]" :label="t(phases[phase][1], phases[phase][2])" :size="34" :paused="!settled" />
              </button>
            </template>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.orbit-track { position: relative; height: 255svh; }
.pin { position: sticky; top: var(--header-height); height: min(calc(100svh - var(--header-height)), 860px); display: grid; align-content: start; padding-top: min(7.5svh,96px); justify-items: center; overflow: clip; isolation: isolate; }
h2 { font-size: clamp(23px,4vw,48px); letter-spacing: -.045em; text-align: center; margin-bottom: min(3svh,40px); }
.scene { position: relative; width: min(84vw,940px,116svh); height: min(64svh,570px); }
.tiles { position: absolute; inset: 0; display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); grid-template-rows: repeat(3,1fr); gap: 14px; }
.tile { position: relative; display: grid; grid-template-columns: minmax(0,1fr); place-items: center; padding: 22px 10px 0; border: 1px solid var(--line); border-radius: 19px; background: color-mix(in srgb,var(--panel) 90%,transparent); box-shadow: inset 0 1px 1px #ffffff45,0 6px 22px #32457409; }
.tile small { position: absolute; top: 12px; left: 16px; color: var(--quiet); font-size: 12px; font-weight: 560; }
.range { width: 86%; }
.card-colors {
  position: absolute; inset: 22px 0 0; pointer-events: none;
  display: flex; flex-direction: column; justify-content: center; gap: 6px; overflow: hidden;
}
.color-band { display: flex; width: 200%; }
.color-band span { flex: 0 0 50%; height: 22px; background: linear-gradient(115deg, #438de5 15%, #e79a62 15% 36%, #6fbeaf 36% 59%, #9d83dd 59% 89%, #438de5 89%); }
.color-band + .color-band span { background: linear-gradient(115deg, #9d83dd 12%, #75baef 12% 38%, #e68698 38% 58%, #eac275 58% 90%, #9d83dd 90%); }
@media (prefers-reduced-motion: no-preference) {
  .color-band { animation: band-flow 8s linear infinite; }
  .color-band + .color-band { animation-duration: 10s; animation-direction: reverse; }
}
@keyframes band-flow { to { transform: translateX(-50%); } }
.volume-card { display: flex; align-items: center; justify-content: center; gap: 12px; width: min(152px, 88%); padding: 13px 0; font-size: 12px; font-weight: 550; }
.volume-card strong { display: block; font-size: 24px; line-height: 1.2; font-variant-numeric: tabular-nums; }
.orb-toggle { cursor: pointer; padding: 0; border: 0; border-radius: 999px; background: none; font-size: 14px; }
.emblem { pointer-events: none; position: absolute; inset: 0; display: grid; place-items: center; opacity: var(--mark,1); }
.emblem::before { content: ''; position: absolute; inset: -20%; background: radial-gradient(ellipse,#8490ff45,transparent 61%); }
.orb { width: min(26%,31svh); transform: rotate(var(--turn,0deg)) scale(var(--mark,1)); filter: drop-shadow(0 16px 28px #5261cd40); }
.is-static, .is-static .pin { height: auto; }
.is-static .pin { position: static; padding-block: clamp(32px,6vw,52px); }
.is-static .scene { height: auto; width: min(94vw,940px); }
.is-static .tiles { position: static; grid-template-rows: none; grid-auto-rows: minmax(148px,auto); }
@media (max-width: 760px) {
  .tiles { grid-template-columns: repeat(2,minmax(0,1fr)); gap: 10px; }
  .tile:last-child { grid-column: 1 / -1; }
  .tile { padding-inline: 4px; }
  .tile small { left: 10px; }
}
@media (max-width: 360px) {
  .tiles { grid-template-columns: 1fr; }
}
</style>
