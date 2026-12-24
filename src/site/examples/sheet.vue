<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { ChevronUp, Pause, Play, SkipBack, SkipForward } from 'lucide-vue-next'
import { GlassSheet, GlassSurfaceProvider, type GlassSurface } from '../../components'
import { t } from '../locale'

withDefaults(defineProps<{ quick?: boolean; surface?: GlassSurface }>(), { surface: 'hybrid', quick: false })
const open = ref(false)
const snap = ref(0.6)
const tracks = [
  { title: 'Blue Hour', color: '#2860d9', glow: '#8df7ed', note: 220 },
  { title: 'Tangerine', color: '#d34d32', glow: '#ffdb79', note: 246.94 },
  { title: 'Daybreak', color: '#7234cd', glow: '#ffb3ea', note: 293.66 },
  { title: 'Seagrass', color: '#006969', glow: '#c3f590', note: 196 },
  { title: 'After Rain', color: '#354693', glow: '#bbb8ff', note: 164.81 },
  { title: 'Petals', color: '#ae225c', glow: '#ffd6ab', note: 261.63 },
  { title: 'Late Summer', color: '#aa4a0d', glow: '#ffe07b', note: 329.63 },
]
const index = ref(0)
const current = computed(() => tracks[index.value])
const playing = ref(false)
const failed = ref(false)
let audio: AudioContext | undefined
let loop: AudioBufferSourceNode | undefined

function stop() {
  loop?.stop()
  loop = undefined
  playing.value = false
}
function play() {
  stop()
  try {
    // A locally synthesized eight-note loop. No audio is fetched or played on mount.
    audio ??= new AudioContext()
    const buffer = audio.createBuffer(1, audio.sampleRate * 4, audio.sampleRate)
    const data = buffer.getChannelData(0)
    const melody = [0, 7, 12, 16, 14, 7, 4, 12]
    for (let i = 0; i < data.length; i++) {
      const time = i / audio.sampleRate
      const beat = time % 0.5
      const pitch = current.value.note * 2 ** (melody[Math.floor(time * 2)] / 12)
      data[i] = 0.14 * Math.sin(2 * Math.PI * pitch * beat) * Math.sin(2 * Math.PI * beat) * Math.exp(-5 * beat)
    }
    loop = audio.createBufferSource()
    loop.buffer = buffer
    loop.loop = true
    loop.connect(audio.destination)
    loop.start()
    playing.value = true
    failed.value = false
    void audio.resume().catch(() => {
      stop()
      failed.value = true
    })
  } catch {
    failed.value = true
  }
}
function select(next: number) {
  index.value = (next + tracks.length) % tracks.length
  if (playing.value) play()
}
watch(open, shown => {
  if (!shown) stop()
})
onUnmounted(() => {
  stop()
  void audio?.close()
})
</script>

<template>
  <GlassSurfaceProvider :surface="surface">
    <GlassSheet v-model="open" v-model:snap="snap" :snap-points="[0.3, 0.6, 0.9]"
      :tempo="quick ? 'quick' : 'default'"
      :title="t('播放队列', 'Play queue')" :close-label="t('关闭', 'Close')" :handle-label="t('调整高度', 'Resize sheet')">
      <template #background>
        <button type="button" class="album" :style="{ '--ink': current.color, '--glow': current.glow }"
          aria-haspopup="dialog" :aria-expanded="open" @click="open = true">
          <span class="record" aria-hidden="true"></span>
          <span class="sleeve">
            <small>STUDIO 07　/　0{{ index + 1 }}</small>
            <strong>{{ current.title }}</strong>
            <span>{{ t('打开播放队列', 'Open play queue') }} <ChevronUp :size="16" /></span>
          </span>
        </button>
      </template>
      <div class="queue">
        <button v-for="(track, i) in tracks" :key="track.title" type="button" :aria-pressed="index === i" @click="select(i)">
          <span class="cover" :style="{ '--ink': track.color, '--glow': track.glow }"></span>
          {{ track.title }}
          <small>0{{ i + 1 }}</small>
        </button>
      </div>
      <template #footer>
        <div class="transport">
          <strong>{{ current.title }}</strong>
          <button type="button" :aria-label="t('上一首', 'Previous')" @click="select(index - 1)"><SkipBack /></button>
          <button type="button" :aria-label="playing ? t('暂停', 'Pause') : t('播放', 'Play')" @click="playing ? stop() : play()">
            <Pause v-if="playing" /><Play v-else />
          </button>
          <button type="button" :aria-label="t('下一首', 'Next')" @click="select(index + 1)"><SkipForward /></button>
        </div>
        <p v-if="failed" role="status">{{ t('无法播放音频', 'Audio unavailable') }}</p>
      </template>
    </GlassSheet>
  </GlassSurfaceProvider>
</template>

<style scoped>
button { font: inherit; color: inherit; cursor: pointer; border: 0; padding: 0; background: transparent; }
button:focus-visible { outline: 2px solid #3291ff; outline-offset: 2px; }
.album { position: relative; display: block; width: min(72vw, 292px); text-align: left; border-radius: 18px; }
.record {
  position: absolute; inset: 4% 0 4% auto; aspect-ratio: 1; border-radius: 50%;
  background: radial-gradient(circle, #17171a 2%, var(--ink) 2% 27%, transparent 28%),
    repeating-radial-gradient(circle, transparent 0 2px, #ffffff15 2px 3px),
    conic-gradient(#0f1118, #414451, #101216, #292932, #101216, #434450, #0f1118);
  box-shadow: 4px 12px 28px #10152733;
}
.sleeve, .cover {
  background: radial-gradient(ellipse at 12% 110%, #070e2e 8%, transparent 62%),
    repeating-radial-gradient(ellipse at 110% -12%, transparent 0 7%, #ffffff52 7.2% 7.5%),
    linear-gradient(130deg, var(--ink) 12%, var(--glow) 66%, var(--ink));
}
.sleeve {
  position: relative; box-sizing: border-box; display: flex; flex-direction: column; align-items: flex-start;
  width: 74%; aspect-ratio: 1; padding: 16px; border-radius: inherit; color: white;
  box-shadow: inset 0 0 0 1px #ffffff40, 0 12px 24px #07184926;
}
.sleeve small { font: 600 11px monospace; letter-spacing: .05em; }
.sleeve strong { margin-top: auto; font-size: clamp(20px, 4vw, 27px); letter-spacing: -.04em; line-height: 1.1; }
.sleeve > span { display: flex; align-items: center; gap: 4px; margin-top: 8px; font-size: 13px; }
.queue button, .transport { display: flex; align-items: center; width: 100%; gap: 12px; font-size: 15px; font-weight: 600; }
.queue button { padding: 8px; border-radius: 14px; }
.queue button[aria-pressed="true"], .transport button:hover { background: color-mix(in srgb, currentColor 9%, transparent); }
.cover { width: 42px; height: 42px; border-radius: 9px; }
.queue small { margin-left: auto; opacity: .62; font-variant-numeric: tabular-nums; }
.transport { gap: 4px; }
.transport strong { margin-right: auto; }
.transport button { flex: none; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; }
.transport svg { width: 20px; fill: currentColor; }
</style>
