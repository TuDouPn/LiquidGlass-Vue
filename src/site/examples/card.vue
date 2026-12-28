<script lang="ts">
interface LuoyangWeather {
  time: string
  temperature: number
  code: number
  high: number
  low: number
}

const refreshEvery = 15 * 60 * 1000
const retryAfter = 5 * 60 * 1000
// Luoyang, Henan, from the Open-Meteo geocoder (id 1801792).
const forecast = 'https://api.open-meteo.com/v1/forecast?latitude=34.67345&longitude=112.43684&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=Asia%2FShanghai&forecast_days=1'
let cached: { weather: LuoyangWeather; fetchedAt: number } | undefined
let pending: Promise<LuoyangWeather> | undefined

function loadWeather(): Promise<LuoyangWeather> {
  if (cached && Date.now() - cached.fetchedAt < refreshEvery) return Promise.resolve(cached.weather)
  if (pending) return pending

  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 12000)
  pending = fetch(forecast, { signal: controller.signal, credentials: 'omit' }).then(async response => {
    if (!response.ok) throw new Error(`Weather request failed (${response.status})`)
    const { current, daily } = await response.json() as {
      current?: { time?: unknown; temperature_2m?: unknown; weather_code?: unknown }
      daily?: { temperature_2m_max?: unknown[]; temperature_2m_min?: unknown[] }
    }
    const time = current?.time
    const temperature = current?.temperature_2m
    const code = current?.weather_code
    const high = daily?.temperature_2m_max?.[0]
    const low = daily?.temperature_2m_min?.[0]
    const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
    if (typeof time !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(time) ||
        !isNumber(temperature) || !isNumber(code) || !isNumber(high) || !isNumber(low)) {
      throw new Error('Incomplete Luoyang forecast')
    }
    const weather = { time, temperature, code, high, low }
    cached = { weather, fetchedAt: Date.now() }
    return weather
  }).finally(() => {
    clearTimeout(timeout)
    pending = undefined
  })
  return pending
}
</script>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { t } from '../locale'
import { GlassCard, type GlassSurface } from '../../components'

withDefaults(defineProps<{ compact?: boolean; surface?: GlassSurface }>(), { surface: 'frosted' })

const scene = ref<HTMLElement>()
const weather = ref<LuoyangWeather>()
const weatherFailed = ref(false)
let visible = false
let disposed = false
let observer: IntersectionObserver | undefined
let timer: number | undefined

async function refreshWeather() {
  window.clearTimeout(timer)
  if (!visible || document.hidden) return
  try {
    const value = await loadWeather()
    if (disposed) return
    weather.value = value
    weatherFailed.value = false
  } catch {
    if (!disposed) weatherFailed.value = true
  }
  if (disposed || !visible || document.hidden) return
  window.clearTimeout(timer)
  const wait = weatherFailed.value || !cached ? retryAfter : Math.max(1000, cached.fetchedAt + refreshEvery - Date.now())
  timer = window.setTimeout(refreshWeather, wait)
}

onMounted(() => {
  if (scene.value && typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting
      void refreshWeather()
    })
    observer.observe(scene.value)
  } else {
    visible = true
    void refreshWeather()
  }
  window.addEventListener('online', refreshWeather)
  document.addEventListener('visibilitychange', refreshWeather)
})

onUnmounted(() => {
  disposed = true
  observer?.disconnect()
  window.clearTimeout(timer)
  window.removeEventListener('online', refreshWeather)
  document.removeEventListener('visibilitychange', refreshWeather)
})

const conditions = computed(() => {
  const code = weather.value?.code
  if (code === undefined) return ''
  if (code <= 1) return t('晴', 'Clear')
  if (code === 2) return t('局部多云', 'Partly cloudy')
  if (code === 3) return t('阴', 'Overcast')
  if (code === 45 || code === 48) return t('雾', 'Fog')
  if (code >= 95) return t('雷暴', 'Thunderstorms')
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return t('降雪', 'Snow')
  if ([56, 57, 66, 67].includes(code)) return t('冻雨', 'Freezing rain')
  if (code >= 51 && code <= 55) return t('毛毛雨', 'Drizzle')
  if (code >= 61 && code <= 82) return t('降雨', 'Rain')
  return t('天气状况未分类', 'Conditions unclassified')
})

const colorRows = [
  ['#256cf1', '#2bbad0', '#e66654', '#50b79c', '#f3c344', '#8161d9', '#4e91f4'],
  ['#9772ec', '#e9bc53', '#327ce4', '#e96690', '#5cb99c', '#ee824c', '#5586e0'],
]
</script>

<template>
  <div ref="scene" class="card-scene" :class="{ 'is-compact': compact }">
    <div v-if="!compact" class="color-scene" aria-hidden="true">
      <div v-for="(row, index) in colorRows" :key="index" class="color-row">
        <div v-for="copy in 2" :key="copy" class="color-cycle">
          <span v-for="color in row" :key="color" :style="{ backgroundColor: color }" />
        </div>
      </div>
    </div>
    <div class="sample-cards">
      <GlassCard :surface="surface" class="sample-card weather" role="group" :aria-label="t('洛阳天气', 'Luoyang weather')" live>
        <strong>{{ t('洛阳', 'Luoyang') }}</strong>
        <div v-if="weather" class="weather-reading" role="status">
          <span class="temperature">{{ Math.round(weather.temperature) }}°</span>
          <p>{{ conditions }} · {{ t('最高', 'High') }} {{ Math.round(weather.high) }}°</p>
          <p v-if="!compact">{{ t('最低', 'Low') }} {{ Math.round(weather.low) }}° · <time :datetime="weather.time + '+08:00'">{{ weather.time.slice(11) }}</time></p>
          <p v-if="weatherFailed">{{ t('更新失败，显示上次数据', 'Update unavailable · last result') }}</p>
        </div>
        <p v-else role="status">{{ weatherFailed ? t('天气暂不可用', 'Weather unavailable') : t('正在更新天气…', 'Loading weather…') }}</p>
        <a class="weather-source" href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a>
      </GlassCard>
      <GlassCard :surface="surface" v-if="!compact" class="sample-card schedule" role="group" :aria-label="t('今日行程', 'Schedule today')" live>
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
.weather-reading { display: grid; gap: 5px; }
.weather p { margin: 0; font-size: 13px; }
.weather-source { justify-self: start; color: inherit; font-size: 11px; text-decoration: underline; text-underline-offset: 2px; }
.card-scene.is-compact { min-height: 0; padding: 0; background: transparent; overflow: visible; }
.is-compact .sample-cards { display: block; width: min(100%, 178px); }
.is-compact .sample-card { min-height: 0; gap: 6px; padding: 12px 16px; }
.is-compact .temperature { font-size: 30px; }
.schedule ul { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
.schedule li { display: grid; gap: 1px; padding-inline-start: 8px; border-inline-start: 2px solid #6793f0; }
.schedule li + li { border-inline-start-color: #e7835b; }
.schedule time { font-size: 12px; font-variant-numeric: tabular-nums; }
</style>
