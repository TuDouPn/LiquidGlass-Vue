<script setup lang="ts">
import { computed, ref } from 'vue'
import { t } from '../locale'
import { GlassCarousel, GlassSurfaceProvider, type GlassSurface } from '../../components'

withDefaults(defineProps<{ surface?: GlassSurface }>(), { surface: 'hybrid' })

const page = ref(2)
const slides = computed(() => [
  { id: 'blue', label: t('潮汐蓝', 'Tidal blue'), color: '#092f52', light: '#45e6e2' },
  { id: 'violet', label: t('极光紫', 'Aurora violet'), color: '#231348', light: '#cda8ff' },
  { id: 'amber', label: t('落日橙', 'Sunset orange'), color: '#522333', light: '#ffc67c' },
  { id: 'green', label: t('森林绿', 'Forest green'), color: '#143b32', light: '#94dcb0' },
])
const labels = computed(() => ({
  previous: t('上一张', 'Previous slide'),
  next: t('下一张', 'Next slide'),
  pages: t('选择幻灯片', 'Choose a slide'),
  page: t('幻灯片', 'Slide'),
  play: t('播放轮播', 'Play slideshow'),
  pause: t('暂停轮播', 'Pause slideshow'),
}))
</script>

<template>
  <div class="carousel-sample">
    <GlassSurfaceProvider :surface="surface">
      <GlassCarousel v-model="page" :items="slides" :label="t('渐变色轮播', 'Gradient carousel')" :labels="labels" :interval="4200" bend loop>
        <template #default="{ item }">
          <div class="color-slide" :style="{ '--deep': item.color, '--bright': item.light }">
            <strong>{{ item.label }}</strong>
          </div>
        </template>
      </GlassCarousel>
    </GlassSurfaceProvider>
  </div>
</template>

<style scoped>
.carousel-sample { width: min(100%, 590px); }
.color-slide {
  min-height: clamp(155px, 26vw, 246px);
  display: grid;
  align-items: end;
  padding: clamp(16px, 3vw, 28px);
  color: #fff;
  background:
    linear-gradient(0deg, rgb(0 0 0 / 58%), transparent 48%),
    radial-gradient(ellipse at 76% 9%, var(--bright), transparent 62%),
    repeating-linear-gradient(128deg, transparent 0 24px, rgb(255 255 255 / 16%) 25px 26px, transparent 27px 45px),
    var(--deep);
}
.color-slide strong { font-size: clamp(21px, 4vw, 38px); line-height: 1.1; font-weight: 650; }
</style>
