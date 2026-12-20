<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { t } from '../locale'
import { GlassButton, GlassProgress, GlassSlider } from '../../components'

const panel = ref<HTMLElement>()
const visible = ref(false)
const playing = ref(false)
const value = ref(35)
const transparency = ref(46)
const tint = computed(() => (100 - transparency.value) / 100)
const refraction = ref(3.2)
const intensity = ref(1.3)
const speed = ref(1)
let observer: IntersectionObserver

onMounted(() => {
  playing.value = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  observer = new IntersectionObserver(entries => {
    visible.value = entries[entries.length - 1].isIntersecting
  })
  observer.observe(panel.value!)
})
onUnmounted(() => observer.disconnect())

watch([playing, visible], ([play, shown], _, cleanup) => {
  if (!play || !shown) return
  let last = performance.now()
  let restartAt = 0
  const timer = window.setInterval(() => {
    const now = performance.now()
    const elapsed = Math.min(now - last, 100)
    last = now
    // One pass takes seven seconds at 1×. Hold the completed state briefly.
    if (value.value >= 100) {
      if (now >= restartAt) value.value = 0
    } else {
      value.value = Math.min(100, Math.round((value.value + elapsed * speed.value / 70) * 100) / 100)
      if (value.value === 100) restartAt = now + 650
    }
  }, 50)
  cleanup(() => window.clearInterval(timer))
})

function seek(amount: number) {
  playing.value = false
  value.value = amount
}
</script>

<template>
  <div ref="panel" class="progress-examples">
    <div class="preview-heading">
      <strong>{{ t('模拟下载', 'Simulated download') }}</strong>
      <GlassButton size="sm" @click="playing = !playing">
        {{ playing ? t('暂停', 'Pause') : t('播放', 'Play') }}
      </GlassButton>
    </div>
    <div class="prism">
      <GlassProgress shape="semicircle" size="lg" :value="value" :liquid-intensity="intensity"
        :tint="tint" :refraction="refraction" :aria-label="t('下载进度', 'Download progress')" />
      <GlassProgress size="lg" :value="value" :liquid-intensity="intensity" :show-value="false"
        :tint="tint" :refraction="refraction"
        :aria-label="t('模拟下载', 'Simulated download')" />
    </div>
    <GlassProgress size="sm" :value="value" :liquid-intensity="intensity" color="#0caa86"
      :tint="tint" :refraction="refraction"
      :label="t('上传封面', 'Uploading artwork')" />
    <div class="controls">
      <GlassSlider v-model="transparency" size="sm" :label="t('玻璃透明度（%）', 'Glass transparency (%)')" />
      <GlassSlider v-model="refraction" size="sm" :max="4" :step="0.05" :label="t('折射强度', 'Refraction')" />
      <GlassSlider v-model="intensity" size="sm" :max="2" :step="0.1" :label="t('液态效果强度', 'Liquid intensity')" />
      <GlassSlider v-model="speed" size="sm" :min="0.25" :max="3" :step="0.25" :label="t('前进速度（倍）', 'Playback speed (×)')" />
      <GlassSlider :model-value="Math.round(value)" size="sm" :label="t('模拟进度（%）', 'Simulated progress (%)')"
        @update:model-value="seek" />
    </div>
    <GlassProgress color="#8655ec" :tint="tint" :refraction="refraction"
      :label="t('正在分析音频…', 'Analyzing audio…')" />
  </div>
</template>

<style scoped>
.progress-examples { width: min(100%, 380px); display: grid; gap: 24px; padding-block: 12px; }
.preview-heading { display: flex; align-items: center; justify-content: space-between; }
.prism {
  display: grid;
  gap: 18px;
  padding: 20px 14px;
  color: #182344;
  border-radius: 18px;
  background:
    radial-gradient(ellipse 98px 54px at 50% 58%, #e5dcff 25%, #e5dcffde 53%, transparent),
    repeating-linear-gradient(126deg, transparent 0 17px, #ffffffa6 17px 19px, #35357266 19px 23px),
    linear-gradient(115deg, #9ce8df, #d8cdff 45%, #ffb8a3 85%, #ffe39e);
}
.controls { display: grid; gap: 20px; padding-block: 20px; border-block: 1px solid #80808040; }
</style>
