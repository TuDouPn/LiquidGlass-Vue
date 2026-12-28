<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { Mountain, Waves, CloudSun, Sunset, Sparkles, Layers, Droplets } from 'lucide-vue-next'
import { GlassCard, GlassSlider, GlassTabBar, GlassTabs, type GlassSurface } from '../components'
import { DEMO_SURFACE } from './example-code'
import { t } from './locale'
import { heroCovered, heroLive, heroRevealing, heroVisible } from './brand-intro'
import lake from './scenes/lake.webp'
import coast from './scenes/coast.webp'
import valley from './scenes/valley.webp'
import dunes from './scenes/dunes.webp'
import aurora from './scenes/aurora.webp'

const root = ref<HTMLElement>()
const scenes = computed(() => [
  { value: 'valley', label: t('云谷', 'Valley'), icon: CloudSun, src: valley },
  { value: 'dunes', label: t('沙丘', 'Dunes'), icon: Sunset, src: dunes },
  { value: 'aurora', label: t('极光', 'Aurora'), icon: Sparkles, src: aurora },
  { value: 'lake', label: t('山湖', 'Lake'), icon: Mountain, src: lake },
  { value: 'coast', label: t('海岸', 'Coast'), icon: Waves, src: coast },
])
const first = scenes.value[0]
const scene = ref(first.value)
// Keep the previous photo fully visible while the next one loads and fades in.
let photoId = 0
const photos = ref([{ id: photoId, scene: first.value, src: first.src, loaded: false }])
watch(scene, value => {
  const next = scenes.value.find(item => item.value === value)
  if (!next) return
  photos.value = photos.value.filter(photo => photo.loaded)
  if (photos.value.at(-1)?.scene !== value) {
    photos.value.push({ id: ++photoId, scene: value, src: next.src, loaded: false })
  }
})

function finishFade(id: number) {
  photos.value = photos.value.filter(photo => photo.id >= id)
  refreshGlass()
}

const failed = new Set<string>()
function nextScene() {
  const items = scenes.value
  const current = items.findIndex(item => item.value === scene.value)
  for (let step = 1; step < items.length; step++) {
    const next = items[(current + step) % items.length]
    if (!failed.has(next.value)) return next
  }
}

function restoreScene(id: number) {
  if (photos.value.at(-1)?.id !== id) return
  failed.add(scene.value)
  const previous = photos.value.at(-2)
  scene.value = previous?.scene ?? nextScene()?.value ?? scene.value
}

// Start a fresh interval after a manual choice, a drag or a return to the hero.
const dragging = ref(false)
function onScenePress(event: PointerEvent) {
  const bar = event.currentTarget as HTMLElement
  if (bar.querySelector('[data-glass-tab-track]')?.hasPointerCapture(event.pointerId)) dragging.value = true
}
const canRotate = computed(() => heroLive.value && !heroCovered.value && !dragging.value && photos.value.at(-1)?.loaded)
watch([scene, canRotate], ([, active], _, cleanup) => {
  if (!active) return
  const next = nextScene()
  if (!next) return
  const preload = new Image()
  preload.fetchPriority = 'low'
  preload.src = next.src
  const timer = window.setTimeout(() => { scene.value = next.value }, 3000)
  cleanup(() => clearTimeout(timer))
})

const materials = computed(() => [
  { value: 'frosted', label: t('磨砂', 'Frosted') },
  { value: 'liquid', label: t('液态', 'Liquid') },
  { value: 'hybrid', label: t('混合', 'Hybrid') },
])
const surface = ref<GlassSurface>(DEMO_SURFACE)
const transparency = ref(50)
// Keep the refracted image intact. Only the tint and blur fade on liquid glass.
const liquid = computed(() => surface.value === 'liquid')
const tint = computed(() => (100 - transparency.value) / 100)
const interactive = !import.meta.env.SSR
const reduced = interactive ? matchMedia('(prefers-reduced-motion: reduce)') : null
let observer: IntersectionObserver | undefined

function syncMotion() {
  heroLive.value = heroVisible.value && (!heroCovered.value || heroRevealing.value) && !reduced?.matches && !document.hidden
}
onMounted(() => {
  heroVisible.value = true
  observer = new IntersectionObserver(entries => {
    heroVisible.value = entries[entries.length - 1].isIntersecting
    syncMotion()
  }, { rootMargin: '-64px 0px 0px' })
  observer.observe(root.value!)
  reduced?.addEventListener('change', syncMotion)
  document.addEventListener('visibilitychange', syncMotion)
  syncMotion()
})
onUnmounted(() => {
  observer?.disconnect()
  reduced?.removeEventListener('change', syncMotion)
  document.removeEventListener('visibilitychange', syncMotion)
  heroVisible.value = heroLive.value = false
})

watch([heroCovered, heroRevealing], syncMotion, { flush: 'post' })
// The panel can finish its first draw after the nested material selector.
watch([heroCovered, root], ([covered, section], _, cleanup) => {
  if (!section) return
  if (!covered) {
    refreshGlass()
    return
  }
  const panel = section.querySelector('.scene-controls')
  if (!panel) return
  const ready = new MutationObserver(() => {
    if (panel.hasAttribute('data-glass-ready')) refreshMaterials()
  })
  ready.observe(panel, { attributes: true, attributeFilter: ['data-glass-ready'] })
  cleanup(() => ready.disconnect())
}, { immediate: true, flush: 'post' })

function refreshMaterials() {
  root.value?.querySelector('.materials')?.dispatchEvent(new Event('glass-refresh'))
}
function refreshGlass() {
  document.querySelector('.site-header .site-nav')?.dispatchEvent(new Event('glass-refresh'))
  root.value?.querySelectorAll('[data-glass-host]').forEach(el => el.dispatchEvent(new Event('glass-refresh')))
}
</script>

<template>
  <section ref="root" class="hero" aria-labelledby="hero-title" data-glass-snapshot-root data-glass-share-layout>
    <div class="scenery" :class="{ moving: heroLive && !heroCovered }" aria-hidden="true">
      <img v-for="photo in photos" :key="photo.id" class="landscape" :src="photo.src" alt="" fetchpriority="high"
        :class="{ loaded: photo.loaded }" @load="failed.delete(photo.scene); photo.loaded = true; refreshGlass()"
        @error="restoreScene(photo.id)" @animationend.self="finishFade(photo.id)" />
    </div>
    <div class="shade" aria-hidden="true" />
    <div class="page-wrap hero-layout">
      <slot />
      <GlassCard v-if="interactive" class="scene-controls" :class="{ liquid, clear: transparency === 100, 'high-clarity': transparency > 55 }"
        :surface="surface" :live="heroLive && (liquid || transparency < 100)" :adaptive="false"
        :tint="liquid ? tint : undefined" :blur="liquid ? 3 * tint : undefined"
        :style="{ '--clarity': transparency / 100 }">
        <div class="material-title"><Layers :size="17" aria-hidden="true" />{{ t('玻璃材质', 'Glass material') }}</div>
        <GlassTabs v-model="surface" class="materials" :options="materials" :label="t('玻璃材质', 'Glass material')"
          :live="heroLive" />
        <div class="clarity">
          <Droplets :size="17" aria-hidden="true" />
          <GlassSlider v-model="transparency" :label="t('透明度', 'Transparency')" :show-value="false" :max="100" size="sm" />
          <span>{{ transparency }}%</span>
        </div>
      </GlassCard>
    </div>
    <GlassTabBar v-if="interactive" v-model="scene" class="scenes" inline :items="scenes" :live="heroLive" :surface="surface"
      @pointerdown="onScenePress" @lostpointercapture="dragging = false"
      :label="t('切换风景', 'Choose scenery')" :collapse-on-scroll="false">
      <template #icon="{ index }"><component :is="scenes[index].icon" :size="22" /></template>
    </GlassTabBar>
  </section>
</template>

<style scoped>
.hero {
  position: relative; isolation: isolate; overflow: hidden; background: linear-gradient(#678ba4, #036a76) var(--page);
  min-height: 100vh; min-height: 100dvh;
  display: grid; grid-template-rows: 1fr auto; justify-items: center;
  padding: calc(var(--header-height) + clamp(8px, 6dvh, 80px)) 0 max(env(safe-area-inset-bottom), clamp(16px, 5dvh, 52px));
}
.scenery, .landscape, .shade { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.landscape { object-fit: cover; object-position: center 53%; opacity: 0; }
.landscape.loaded { opacity: 1; }
.landscape.loaded:not(:first-child) { animation: scene-fade .65s ease-in-out; }
@keyframes scene-fade { from { opacity: 0; } }
@media (prefers-reduced-motion: no-preference) {
  .scenery { animation: drift 12s ease-in-out infinite alternate paused; }
  .scenery.moving { animation-play-state: running; }
}
@keyframes drift { to { transform: scale(1.16) translate(-2%, 1.8%); } }
.shade { background: linear-gradient(90deg, #04162b9c, #03142763 46%, #04172c08 80%); }
.hero-layout {
  position: relative; display: grid; grid-template-columns: 1fr 344px;
  align-items: center; gap: 48px; padding: 0 2% 32px;
}
.scene-controls {
  position: relative; display: grid; width: 100%; padding: 24px; gap: 16px;
  color: var(--ink); box-shadow: inset 0 0 0 1px #ffffff52, 0 18px 50px #0a182129;
}
.scene-controls:not(.liquid) :deep(> canvas) { opacity: calc(1 - var(--clarity)); }
.scene-controls:not([data-glass-ready]) { background: color-mix(in srgb, var(--panel) calc(100% - var(--clarity) * 100%), transparent); }
.scene-controls.clear {
  --glass-card-shadow: none;
  box-shadow: none; border-color: transparent;
  backdrop-filter: none; -webkit-backdrop-filter: none;
}
.material-title, .clarity { transition: color .24s ease, text-shadow .24s ease; }
.scene-controls svg { transition: filter .24s ease; }
.scene-controls.high-clarity :is(.material-title, .clarity) { color: white; text-shadow: 0 1px 4px #001022, 0 0 10px #001022b0; }
.high-clarity svg { filter: drop-shadow(0 1px 2px #001022); }
.material-title { display: flex; align-items: center; gap: 9px; }
.material-title, .scene-controls :deep(label), .scene-controls :deep(label span) { color: inherit; font-size: 15px; font-weight: 550; }
.materials :deep([role="radio"]) { flex: 1; padding-inline: 4px; }
.clarity { position: relative; margin-top: 5px; }
.clarity > svg { position: absolute; top: 2px; left: 0; }
.clarity :deep(label) { margin-left: 22px; }
.clarity > span { position: absolute; right: 2px; top: 1px; font-size: 14px; font-variant-numeric: tabular-nums; }
.hero .scenes { width: min(460px, 94%); --tab-bar-accent: var(--ink); }
.hero .scenes :deep(.bar-label) { font-size: 12px; }
@media (max-width: 1000px) {
  .hero-layout { padding-inline: 0; grid-template-columns: 1fr 318px; gap: 28px; }
}
@media (max-width: 820px) {
  .hero { padding-top: calc(var(--header-height) + clamp(12px, 4dvh, 40px)); padding-bottom: max(20px, env(safe-area-inset-bottom)); }
  .shade { background: linear-gradient(#06162999, #05152570 38%, #05152508 75%); }
  .hero-layout { grid-template-columns: minmax(0,1fr); justify-items: center; align-content: space-evenly; gap: clamp(16px, 5dvh, 44px); padding-bottom: clamp(14px, 3dvh, 24px); }
  .scene-controls { max-width: 344px; padding: 19px 20px; gap: 11px; }
}
@media (max-height: 600px) {
  .hero { padding-block: calc(var(--header-height) + 6px) max(10px, env(safe-area-inset-bottom)); }
  .hero-layout { gap: 12px; padding-bottom: 10px; }
  .scene-controls { gap: 8px; padding: 14px; }
  .hero .scenes { --bar-height: 56px; }
}
@media (min-width: 580px) and (max-height: 510px) {
  .hero-layout { grid-template-columns: 1fr 40%; }
}
</style>
