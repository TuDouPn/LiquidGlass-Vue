<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { t } from '../locale'
import { GlassButton, GlassProgress } from '../../components'

const total = 128
const downloaded = ref(64)
const running = ref(false)
const complete = computed(() => downloaded.value === total)
let timer: number

function pause() {
  window.clearInterval(timer)
  running.value = false
}

function toggle() {
  if (running.value) return pause()
  if (complete.value) downloaded.value = 0
  running.value = true
  timer = window.setInterval(() => {
    downloaded.value = Math.min(total, downloaded.value + 2)
    if (complete.value) pause()
  }, 160)
}

onUnmounted(pause)
</script>

<template>
  <div class="download">
    <div class="album">
      <span class="cover" aria-hidden="true" />
      <div class="track">
        <strong>Blue Hour</strong>
        <span>{{ downloaded }} / {{ total }}&nbsp;MB</span>
      </div>
      <GlassButton size="sm" @click="toggle">
        {{ complete ? t('重新下载', 'Restart') : running ? t('暂停', 'Pause') : t('继续', 'Resume') }}
      </GlassButton>
    </div>
    <GlassProgress :value="downloaded" :max="total" size="lg"
      :label="complete ? t('下载完成', 'Download complete') : running ? t('正在下载', 'Downloading') : t('下载已暂停', 'Download paused')" />
  </div>
</template>

<style scoped>
.download { width: min(100%, 380px); container-type: inline-size; }
.album { display: flex; gap: 12px; align-items: center; margin-bottom: 22px; }
.cover {
  flex: none;
  width: 56px;
  aspect-ratio: 1;
  border-radius: 13px;
  background:
    repeating-radial-gradient(ellipse at 90% 120%, transparent 0 3px, #ffffff52 3.5px 4px),
    linear-gradient(145deg, #242465, #3760fb 44%, #97f4ef 68%, #6358ce);
}
.track { flex: 1; display: grid; gap: 4px; }
.track span { font-size: 13px; opacity: .76; font-variant-numeric: tabular-nums; }
@container (max-width: 300px) {
  .album { gap: 8px; }
  .cover { width: 40px; }
  .track span { font-size: 12px; }
}
</style>
