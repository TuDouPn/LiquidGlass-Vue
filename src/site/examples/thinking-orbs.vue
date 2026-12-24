<script setup lang="ts">
import { ref } from 'vue'
import { t } from '../locale'
import { GlassThinkingOrbs, type ThinkingOrbState, GlassSurfaceProvider, type GlassSurface } from '../../components'

withDefaults(defineProps<{ surface?: GlassSurface }>(), { surface: 'hybrid' })

const phases = {
  idle: t('等待指令', 'Idle'),
  listening: t('正在聆听', 'Listening'),
  thinking: t('正在思考', 'Thinking'),
  planning: t('制定计划', 'Planning'),
  searching: t('检索资料', 'Searching'),
  connecting: t('连接工具', 'Connecting'),
  working: t('执行任务', 'Working'),
  solving: t('推理解题', 'Solving'),
  writing: t('撰写回复', 'Writing'),
}
const state = ref<ThinkingOrbState>('thinking')
</script>

<template>
  <div class="orb-demo">
    <GlassSurfaceProvider :surface="surface">
      <GlassThinkingOrbs :state="state" :size="60" :label="phases[state] + '…'" />
    </GlassSurfaceProvider>
    <div class="orb-options">
      <button v-for="(label, key) in phases" :key="key" type="button"
        :aria-pressed="key === state" @click="state = key">
        <GlassThinkingOrbs :state="key" :size="24" aria-hidden="true" />
        {{ label }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.orb-demo { width: 100%; display: grid; justify-items: center; gap: 42px; padding: 22px 0 6px; font-size: 20px; }
.orb-options { display: grid; width: min(100%, 500px); grid-template-columns: repeat(3, 1fr); gap: 7px; }
.orb-options button {
  font: 500 13px/1.4 system-ui, sans-serif; color: inherit; cursor: pointer;
  display: flex; align-items: center; justify-content: center; gap: 8px;
  padding: 9px 0; border-radius: 12px; background: transparent; border: 1px solid transparent;
}
.orb-options button:hover { background: color-mix(in srgb, currentColor 4%, transparent); }
.orb-options button[aria-pressed=true] {
  background: color-mix(in srgb, currentColor 8%, transparent);
  border-color: color-mix(in srgb, currentColor 18%, transparent);
}
@media (max-width: 560px) {
  .orb-options button { flex-direction: column; font-size: 12px; gap: 5px; }
  .orb-demo { gap: 24px; }
}
</style>
