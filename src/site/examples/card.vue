<script setup lang="ts">
import { t } from '../locale'
import { GlassCard } from '../../components'

const colorRows = [
  ['#256cf1', '#2bbad0', '#e66654', '#50b79c', '#f3c344', '#8161d9', '#4e91f4'],
  ['#9772ec', '#e9bc53', '#327ce4', '#e96690', '#5cb99c', '#ee824c', '#5586e0'],
]
</script>

<template>
  <div class="card-scene">
    <div class="color-scene" aria-hidden="true">
      <div v-for="(row, index) in colorRows" :key="index" class="color-row">
        <div v-for="copy in 2" :key="copy" class="color-cycle">
          <span v-for="color in row" :key="color" :style="{ backgroundColor: color }" />
        </div>
      </div>
    </div>
    <div class="sample-cards">
      <GlassCard class="sample-card weather" role="group" :aria-label="t('杭州天气', 'Hangzhou weather')" live>
        <strong>{{ t('杭州', 'Hangzhou') }}</strong>
        <span class="temperature">16°</span>
        <p>{{ t('多云 · 最高 19°', 'Cloudy · High 19°') }}</p>
      </GlassCard>
      <GlassCard class="sample-card schedule" role="group" :aria-label="t('今日行程', 'Schedule today')" live>
        <strong>{{ t('今日行程', 'Schedule today') }}</strong>
        <ul>
          <li><time datetime="10:00">10:00</time> {{ t('设计评审', 'Design review') }}</li>
          <li><time datetime="14:30">14:30</time> {{ t('团队例会', 'Team meeting') }}</li>
        </ul>
      </GlassCard>
    </div>
  </div>
</template>

<style scoped>
.card-scene {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  min-height: clamp(280px, 42vw, 385px);
  display: grid;
  place-items: center;
  padding: 32px 16px;
  background: #edf0f5;
}

.dark .card-scene { background: #1c212b; }

.color-scene {
  position: absolute;
  z-index: -1;
  inset: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: center;
  gap: 13px;
  pointer-events: none;
}

.dark .color-scene { opacity: 0.78; }

.color-row { display: flex; width: max(200%, 950px); }
.color-cycle { display: flex; flex: 0 0 50%; gap: 13px; padding-inline-end: 13px; box-sizing: border-box; }
.color-cycle span { flex: 1; height: clamp(34px, 5vw, 48px); border-radius: 99px; }
.color-cycle span:nth-child(3n + 1) { flex-grow: 0.6; }
.color-cycle span:nth-child(3n + 2) { flex-grow: 1.45; }

@media (prefers-reduced-motion: no-preference) {
  .color-row { animation: color-flow 23s -2s linear infinite; }
  .color-row + .color-row { animation: color-flow 28s -1s linear infinite reverse; }
}

@keyframes color-flow { to { transform: translateX(-50%); } }

.sample-cards {
  width: min(100%, 407px);
  display: grid;
  grid-template-columns: minmax(0, 0.84fr) minmax(0, 1.16fr);
  gap: 12px;
}

.sample-card {
  display: grid;
  align-content: start;
  gap: 10px;
  min-height: 155px;
  padding: clamp(12px, 3.2vw, 22px);
}

.temperature { font-size: clamp(40px, 6vw, 55px); line-height: 0.98; letter-spacing: -0.075em; }
.weather p { margin: 0; font-size: 13px; }
.schedule ul { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
.schedule li { display: grid; gap: 1px; padding-inline-start: 8px; border-inline-start: 2px solid #6793f0; }
.schedule li + li { border-inline-start-color: #e7835b; }
.schedule time { font-size: 12px; font-variant-numeric: tabular-nums; }
</style>
