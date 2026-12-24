<script setup lang="ts">
import { computed } from 'vue'
import { t } from '../locale'
import { GlassCarousel, GlassSurfaceProvider } from '../../components'

const sessions = computed(() => [
  { id: 'water', label: t('沿河晨跑', 'Run along the river'), time: '07:30', color: '#27657a' },
  { id: 'paper', label: t('纸张与墨色', 'Paper and ink'), time: '11:00', color: '#64547e' },
  { id: 'tea', label: t('午后茶席', 'Afternoon tea'), time: '15:00', color: '#56683a' },
  { id: 'lights', label: t('城市夜景', 'City lights'), time: '19:30', color: '#684363' },
])
const labels = computed(() => ({
  previous: t('上一张', 'Previous slide'),
  next: t('下一张', 'Next slide'),
  pages: t('选择日程', 'Choose a session'),
  page: t('日程', 'Session'),
}))
</script>

<template>
  <GlassSurfaceProvider surface="hybrid">
    <div class="reel-sample">
      <GlassCarousel :items="sessions" :label="t('周末日程', 'Weekend schedule')" :labels="labels" orientation="vertical" :height="300" :default-page="2" bend>
        <template #default="{ item }">
          <div class="session" :style="{ backgroundColor: item.color }">
            <time :datetime="item.time">{{ item.time }}</time>
            <strong>{{ item.label }}</strong>
          </div>
        </template>
      </GlassCarousel>
    </div>
  </GlassSurfaceProvider>
</template>

<style scoped>
.reel-sample { width: min(100%, 430px); }
.session {
  display: grid;
  align-content: end;
  gap: 6px;
  padding: clamp(15px, 3vw, 26px);
  color: #fff;
  background-image: linear-gradient(125deg, rgb(255 255 255 / 22%), transparent 54%), repeating-linear-gradient(0deg, transparent 0 22px, rgb(255 255 255 / 13%) 23px 24px);
}
.session time { font-variant-numeric: tabular-nums; }
.session strong { font-size: clamp(20px, 4vw, 31px); line-height: 1.12; }
</style>
