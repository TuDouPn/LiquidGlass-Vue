<script setup lang="ts">
import { t } from '../locale'
import { nextTick, ref } from 'vue'
import { GlassButton, sweepFrom, sweepPage, type SweepFrom } from '../../components'

const alternate = ref(false)
const direction = ref<SweepFrom>('left')

function turn(event: MouseEvent) {
  if (!(event.currentTarget instanceof HTMLElement)) return
  const change = () => {
    alternate.value = !alternate.value
    return nextTick()
  }
  if (!sweepPage({
    ...sweepFrom(event.currentTarget, direction.value),
    colors: ['#153e84', '#0d72d7', '#43b6ff', '#ddf3ff'],
    work: Promise.resolve(),
    change,
  })) void change()
}
</script>

<template>
  <div class="grid justify-items-center gap-3">
    <strong aria-live="polite">{{ alternate ? t('第二幕 · 日光', 'Scene 2 · Daylight') : t('第一幕 · 夜色', 'Scene 1 · Night') }}</strong>
    <label>{{ t('波浪起点', 'Wave origin') }}
      <select v-model="direction">
        <option value="left">{{ t('左侧', 'Left') }}</option>
        <option value="top">{{ t('顶部', 'Top') }}</option>
        <option value="center">{{ t('按钮中心', 'Button center') }}</option>
      </select>
    </label>
    <GlassButton surface="hybrid" @click="turn">{{ t('切换场景', 'Switch scene') }}</GlassButton>
  </div>
</template>
