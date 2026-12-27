<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { ImagePlus, Move, RotateCcw, X } from 'lucide-vue-next'
import { GlassCard, GlassSlider, GlassSwitch } from '../components'
import { t } from './locale'
import PlaygroundBackdrop from './PlaygroundBackdrop.vue'
import { DEMO_SURFACE } from './example-code'
import { controls, materials, opticsOf } from './playground'

const interactive = !import.meta.env.SSR
const surfaces = [
  ['liquid', '液态', 'Liquid'], ['frosted', '磨砂', 'Frosted'],
  ['hybrid', '混合', 'Hybrid'], ['clear', '透明', 'Clear'],
] as const
const surface = ref<(typeof surfaces)[number][0]>(DEMO_SURFACE)
const amount = ref(50)
const adaptive = ref(true)
const dye = ref('#5487ff')
const colored = ref(false)
const selected = ref(0)
const values = ref({ ...materials[0] })
const optics = computed(() => opticsOf(values.value))
const scene = ref<HTMLElement>()
const position = ref({ x: 0.5, y: 0.5 })
const background = ref(0)
const file = ref<HTMLInputElement>()
const photo = ref('')
const error = ref(false)
const custom = computed(() => controls.some(c => values.value[c.key] !== materials[selected.value][c.key]))
const backgrounds = [
  { zh: '落日', en: 'Sunset' }, { zh: '棋盘', en: 'Checks' }, { zh: '色带', en: 'Stripes' },
]

function preset(index: number) {
  selected.value = index
  values.value = { ...materials[index] }
}
function reset() {
  amount.value = 50
  adaptive.value = true
  dye.value = '#5487ff'
  colored.value = false
  preset(selected.value)
  position.value = { x: 0.5, y: 0.5 }
}
function refresh() {
  scene.value?.querySelector('[data-glass-host]')?.dispatchEvent(new Event('glass-refresh'))
}
watch([position, background, photo], refresh, { flush: 'post' })

function discard() {
  if (photo.value) URL.revokeObjectURL(photo.value)
  photo.value = ''
}
onUnmounted(discard)
function loadPhoto() {
  const input = file.value
  const image = input?.files?.[0]
  if (!image || !input) return
  input.value = ''
  error.value = !['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(image.type)
  if (error.value) return
  discard()
  photo.value = URL.createObjectURL(image)
  background.value = -1
}
function removePhoto() {
  if (background.value === -1) background.value = 0
  discard()
}

let held: { id: number; x: number; y: number; width: number; height: number } | undefined
let dragged = false
function grab(event: PointerEvent) {
  if (!scene.value || held || !event.isPrimary || event.button !== 0) return
  const target = event.currentTarget as HTMLElement
  target.setPointerCapture(event.pointerId)
  dragged = false
  const width = scene.value.clientWidth - target.offsetWidth
  const height = scene.value.clientHeight - target.offsetHeight
  held = { id: event.pointerId, width, height, x: event.clientX, y: event.clientY }
}
const clamp = (n: number) => Math.min(1, Math.max(0, n))
function move(event: PointerEvent) {
  if (held?.id !== event.pointerId) return
  const dx = event.clientX - held.x
  const dy = event.clientY - held.y
  if (!dragged && Math.hypot(dx, dy) < 4) return
  dragged = true
  held.x = event.clientX
  held.y = event.clientY
  position.value = { x: clamp(position.value.x + dx / held.width), y: clamp(position.value.y + dy / held.height) }
}
function release(event: PointerEvent) {
  if (held?.id === event.pointerId) held = undefined
}
function center(event: MouseEvent) {
  if (!dragged || !event.detail) position.value = { x: .5, y: .5 }
}
function nudge(event: KeyboardEvent) {
  if (event.key === 'Enter' || event.key === 'Home') {
    event.preventDefault()
    position.value = { x: .5, y: .5 }
    return
  }
  const delta = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[event.key]
  if (!delta) return
  event.preventDefault()
  position.value = { x: clamp(position.value.x + delta[0] * .05), y: clamp(position.value.y + delta[1] * .05) }
}
</script>

<template>
  <section class="page-wrap playground">
    <h1>{{ t('玻璃实验室', 'Glass Playground') }}</h1>
    <p v-if="!interactive">{{ t('调节玻璃材质、透明度和背景，观察折射效果。', 'Adjust the glass surface, transparency, and background to explore refraction.') }}</p>
    <div v-else class="lab-layout">
      <div class="preview">
        <div ref="scene" class="scene" :data-background="background" data-glass-snapshot-root>
          <PlaygroundBackdrop v-if="background === 0" />
          <img v-if="background === -1" alt="" :src="photo" @load="refresh" @error="error = true; removePhoto()">
          <GlassCard class="sample" :surface="surface" :adaptive="adaptive"
            :tint-amount="amount / 100" :tint-color="colored ? dye + '66' : undefined"
            v-bind="surface === 'liquid' ? { tint: values.tint, blur: values.blur, optics } : {}"
            :style="{ left: position.x * 100 + '%', top: position.y * 100 + '%', translate: -position.x * 100 + '% ' + -position.y * 100 + '%' }">
            <button type="button" class="grip" :aria-label="t('拖动或按方向键移动，点击居中', 'Drag or use arrow keys to move. Click to center.')"
              @pointerdown="grab" @pointermove="move" @lostpointercapture="release"
              @keydown="nudge" @click="center">
              <Move :size="30" :stroke-width="1.6" />
            </button>
          </GlassCard>
          <p class="hint">
            <span>{{ t('拖动玻璃，观察边缘折射', 'Drag the glass to see the edges bend') }}</span>
            <span>{{ t('WebGL2 不可用，仅预览 CSS 磨砂', 'CSS preview only. WebGL2 is unavailable.') }}</span>
          </p>
        </div>
        <div class="swatches" role="group" :aria-label="t('预览背景', 'Preview background')">
          <button v-for="(item, i) in backgrounds" :key="item.en" type="button" :data-background="i"
            :aria-label="t(item.zh, item.en)" :aria-pressed="background === i" @click="background = i; error = false"></button>
          <button v-if="photo" type="button" :aria-label="t('我的图片', 'My photo')" :aria-pressed="background === -1" @click="background = -1">
            <img alt="" :src="photo">
          </button>
          <button v-if="photo" type="button" :aria-label="t('移除图片', 'Remove image')" @click="removePhoto"><X :size="16" /></button>
          <button type="button" :aria-label="t('上传本地背景', 'Choose local background')" :title="t('图片只在本地使用', 'Images stay on this device')" @click="file?.click()"><ImagePlus :size="18" /></button>
          <input ref="file" hidden type="file" accept="image/jpeg,image/png,image/webp,image/avif" @change="loadPhoto">
        </div>
        <p v-if="error" role="alert">{{ t('无法读取图片，请选择 JPEG、PNG、WebP 或 AVIF。', 'Choose a valid JPEG, PNG, WebP or AVIF image.') }}</p>
      </div>
      <div class="settings">
        <div class="settings-head">
          <h2>{{ t('材质预设', 'Materials') }}</h2>
          <button class="reset" type="button" @click="reset"><RotateCcw :size="14" />{{ t('重置', 'Reset') }}</button>
        </div>
        <div class="presets" role="group" :aria-label="t('玻璃材质', 'Glass surface')">
          <button v-for="[id, zh, en] in surfaces" :key="id" type="button"
            :aria-pressed="surface === id" @click="surface = id">{{ t(zh, en) }}</button>
        </div>
        <template v-if="surface === 'liquid'">
          <div class="presets">
            <button v-for="(item, i) in materials" :key="item.en" type="button"
              :aria-pressed="i === selected && !custom" @click="preset(i)">{{ t(item.zh, item.en) }}</button>
          </div>
          <div v-for="control in controls" :key="control.key" class="setting">
            <GlassSlider v-model="values[control.key]" :label="t(control.zh, control.en)" size="sm" :min="control.min" :max="control.max" :step="control.step" />
          </div>
        </template>
        <template v-else>
          <GlassSlider v-if="surface === 'frosted'" v-model="amount" :label="t('磨砂强度', 'Frost amount')" size="sm" />
          <div v-if="surface !== 'hybrid'" class="lab-option">
            <GlassSwitch v-model="adaptive" size="sm" label-side="left" :label="t('根据背景调整对比度', 'Adaptive contrast')" />
          </div>
          <div class="lab-option">
            <GlassSwitch v-model="colored" size="sm" label-side="left" :label="t('着色', 'Tint')" />
            <input v-model="dye" type="color" :aria-label="t('玻璃颜色', 'Tint color')" @input="colored = true">
          </div>
          <p class="lab-note">{{ surface === 'hybrid' ? t('浅色背景上，高光跟随指针。深色背景上，卡片使用液态玻璃。', 'On light backgrounds the highlight follows the pointer. Dark backgrounds use liquid glass.') : t('拖动玻璃，对比不同背景上的明暗变化。', 'Drag the glass across the scene to compare contrast.') }}</p>
        </template>
      </div>
    </div>
  </section>
</template>

<style scoped>
.playground { padding-block: clamp(32px, 5vw, 64px) 80px; }
.settings-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
h1 { margin-bottom: 28px; font-size: clamp(30px, 4vw, 52px); letter-spacing: -.045em; line-height: 1.12; }
h2 { font-size: 18px; letter-spacing: -.02em; }
button { padding: 0; border: 0; background: transparent; color: inherit; cursor: pointer; }
.reset {
  color: var(--quiet);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  flex: none;
  font-size: 13px;
  font-weight: 600;
  min-height: 40px;
  border-radius: 24px;
}
.reset:hover { color: var(--accent); }
.lab-layout { display: grid; grid-template-columns: minmax(0, 1fr) minmax(310px, 31%); gap: clamp(22px, 3vw, 44px); }
.preview { min-width: 0; display: flex; flex-direction: column; gap: 16px; }
.scene {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  display: block;
  border-radius: 24px;
  background: #354786;
  flex: 1;
  min-height: 400px;
}
.scene > :is(svg, img) { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; pointer-events: none; }
[data-background="1"] {
  background-color: #fcf4e7;
  background-image: repeating-linear-gradient(0deg, #244dbb9e 0 34px, transparent 34px 68px),
    repeating-linear-gradient(90deg, #244dbb9e 0 34px, transparent 34px 68px);
}
[data-background="2"] {
  background-color: #3832ac;
  background-image: repeating-linear-gradient(125deg, #211f55 0 54px, #fe6447 54px 108px, #ffc583 108px 162px, #84ddc8 162px 216px, #7473eb 216px 270px);
}
.sample { position: absolute; width: min(53%, 278px); aspect-ratio: 1.5; border-radius: clamp(28px, 4vw, 52px); }
.grip {
  display: grid;
  position: absolute;
  inset: 0;
  place-items: center;
  width: 100%;
  height: 100%;
  border-radius: inherit;
  color: white;
  cursor: grab;
  touch-action: none;
  user-select: none;
}
.grip svg { filter: drop-shadow(0 1px 3px #11162780); }
.grip:active { cursor: grabbing; }
.grip:focus-visible { outline: 3px solid white; outline-offset: -5px; }
.hint {
  position: absolute; left: 50%; bottom: 18px; translate: -50% 0;
  width: max-content; max-width: 95%; text-align: center; padding: 6px 12px; border-radius: 24px; pointer-events: none;
  background: rgb(15 13 42 / .54); color: #fff; font-size: 13px;
}
.scene:has(.grip:active) .hint { display: none; }
.sample[data-glass-ready] + .hint span:last-child,
.sample:not([data-glass-ready]) + .hint span:first-child { display: none; }
.swatches { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.swatches button {
  display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%;
  border: 1px solid var(--line); overflow: hidden;
}
.swatches button[data-background="0"] { background: linear-gradient(155deg,#6267df,#ffb196 45%,#554ca9 48%,#6de4f0 70%,#5931b9 71%); }
.swatches button[data-background="1"] { background-size: 18% 18%; background-image: linear-gradient(#254ec0a1 50%, transparent 50%), linear-gradient(90deg,#254ec0a1 50%,transparent 50%); }
.swatches button[data-background="2"] { background: linear-gradient(125deg, #211f55 20%, #fe6447 20% 40%, #ffc583 40% 60%, #84ddc8 60% 80%, #7473eb 80%); }
.swatches button[aria-pressed="true"] { outline: 2px solid var(--ink); outline-offset: 2px; }
.swatches img { width: 100%; height: 100%; object-fit: cover; }
.settings { border: 1px solid var(--line); background: var(--panel); border-radius: 24px; padding: 16px 24px 20px; min-width: 0; }
.lab-note { color: var(--quiet); font-size: 14px; line-height: 1.6; }
.lab-option { display: flex; align-items: center; gap: 12px; margin-block: 16px; }
.lab-option > :first-child { flex: 1; justify-content: space-between; }
.lab-option input { height: 26px; width: 36px; cursor: pointer; padding: 0; border: 0; background: transparent; }
.presets { display: flex; gap: 3px; padding: 4px; background: var(--surface); border-radius: 14px; margin: 10px 0 20px; }
.presets button { flex: 1; min-height: 34px; border-radius: 11px; font-weight: 600; font-size: 14px; color: var(--quiet); }
.presets button[aria-pressed="true"] { background: var(--panel); color: var(--ink); box-shadow: 0 1px 4px rgb(0 0 0 / .1); }
.setting + .setting { margin-top: 14px; }
@media (max-width: 800px) {
  .lab-layout { display: flex; flex-direction: column; gap: 16px; }
  h1 { margin-bottom: 20px; }
  .preview { position: sticky; top: var(--header-height); z-index: 2; background: var(--page); padding: 10px 0; gap: 12px; }
  .scene { flex: none; min-height: 0; height: clamp(190px, 33dvh, 320px); border-radius: 18px; }
  .sample { max-width: 220px; }
  .settings :deep(input), .settings button { scroll-margin-top: calc(clamp(190px, 33dvh, 320px) + 80px); }
  .hint { bottom: 10px; font-size: 12px; }
  .swatches { gap: 7px; }
  .swatches button { width: 30px; height: 30px; }
}
@media (max-height: 600px) { .preview { position: static; } }
</style>
