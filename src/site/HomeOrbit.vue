<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { Pause, Play } from 'lucide-vue-next'
import { GlassActionButton, GlassButton, GlassButtonGroup, GlassCheckbox, GlassCounter, GlassInput, GlassSlider, GlassSwitch, GlassTabs } from '../components'
import { t } from './locale'
import GlassMark from './GlassMark.vue'

const track = ref<HTMLElement>()
const grid = ref<HTMLElement>()
const staticLayout = matchMedia('(max-width: 760px), (pointer: coarse), (prefers-reduced-motion: reduce), (max-height: 590px)')
const isStatic = ref(staticLayout.matches)
const ready = ref(isStatic.value)
const settled = ref(isStatic.value)
const notifications = ref(true)
const playing = ref(false)
const nickname = ref('')
const volume = ref(68)
const period = ref<string | null>('day')
const checked = ref(true)
const likes = ref(12846)
const names = ['Switch', 'Tabs', 'Button', 'Checkbox', 'Counter', 'Slider', 'Action Button', 'Button Group', 'Input']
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

  const resize = new ResizeObserver(measure)
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) {
      ready.value = true
      measure()
    }
  }, { rootMargin: '160px' })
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
      ready.value = settled.value = true
      for (const { node } of cards) node.removeAttribute('style')
      return
    }
    resize.observe(stage)
    resize.observe(section)
    observer.observe(section)
    window.addEventListener('scroll', schedule, { passive: true })
  }
  updateLayout()
  staticLayout.addEventListener('change', updateLayout)
  cleanup = () => {
    staticLayout.removeEventListener('change', updateLayout)
    stopOrbit()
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
        <div ref="grid" class="tiles" data-glass-scroll="settled" :inert="!settled">
          <div v-for="(name, i) in names" :key="i" class="tile">
            <small>{{ name }}</small>
            <template v-if="ready">
              <GlassSwitch v-if="i === 0" v-model="notifications" :label="t('通知', 'Alerts')" />
              <GlassTabs v-else-if="i === 1" v-model="period" :label="t('周期', 'Period')"
                :options="[{ value: 'day', label: t('日', 'Day') }, { value: 'week', label: t('周', 'Week') }]" />
              <GlassButton v-else-if="i === 2" :aria-pressed="playing" @click="playing = !playing">
                <template #icon><component :is="playing ? Pause : Play" /></template>{{ playing ? t('暂停', 'Pause') : t('播放', 'Play') }}
              </GlassButton>
              <GlassCheckbox v-else-if="i === 3" v-model="checked" :label="t('已完成', 'Done')" />
              <button v-else-if="i === 4" class="count" :aria-label="t('计数加一', 'Add one')" @click="likes++">
                <GlassCounter :value="likes" /> +
              </button>
              <div v-else-if="i === 5" class="range"><GlassSlider v-model="volume" :label="t('音量', 'Volume')" roll-value /></div>
              <GlassActionButton v-else-if="i === 6" :label="t('保存', 'Save')" :action="save" :pending-label="t('保存中', 'Saving')" :success-label="t('已保存', 'Saved')" />
              <GlassButtonGroup v-else-if="i === 7" :label="t('调整计数', 'Adjust counter')"
                :options="[{ value: '-10', label: '−10' }, { value: '10', label: '+10' }]"
                @select="likes += Number($event)" />
              <div v-else class="range"><GlassInput v-model="nickname" :label="t('昵称', 'Name')" :clear-label="t('清空', 'Clear')" placeholder="LiquidGlass" /></div>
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
.count { font-weight: 680; font-size: clamp(20px,3vw,34px); cursor: pointer; background: none; border: 0; }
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
