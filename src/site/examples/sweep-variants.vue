<script setup lang="ts">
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
    <strong aria-live="polite">{{ alternate ? '第二幕 · 日光' : '第一幕 · 夜色' }}</strong>
    <label>波浪起点
      <select v-model="direction">
        <option value="left">左侧</option>
        <option value="top">顶部</option>
        <option value="center">按钮中心</option>
      </select>
    </label>
    <GlassButton @click="turn">切换场景</GlassButton>
  </div>
</template>
