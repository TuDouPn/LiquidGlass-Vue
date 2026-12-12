<script setup lang="ts">
import { Mail, Package } from 'lucide-vue-next'
import SwipeListExample from './examples/swipe-list.vue'

defineProps<{ animatedBackground?: boolean }>()

const colors = [
  ['#256cf1', '#2bbad0', '#e66654', '#50b79c', '#f3c344', '#8161d9', '#4e91f4'],
  ['#9772ec', '#e9bc53', '#327ce4', '#e96690', '#5cb99c', '#ee824c', '#5586e0'],
]
</script>

<template>
  <div class="swipe-list-scene" :class="{ 'swipe-list-scene-colored': animatedBackground }">
    <div v-if="animatedBackground" class="swipe-list-bands" aria-hidden="true">
      <div v-for="(row, index) in colors" :key="index" class="swipe-list-band">
        <div v-for="copy in 2" :key="copy" class="swipe-list-band-repeat">
          <span v-for="color in row" :key="color" :style="{ backgroundColor: color }" />
        </div>
      </div>
    </div>
    <div class="swipe-list-example">
      <SwipeListExample :live="animatedBackground">
        <template #leading="{ item }">
          <span class="message-icon" :class="{ 'message-icon-invite': item.id === 'invite' }">
            <component :is="item.id === 'parcel' ? Package : Mail" :size="19" aria-hidden="true" />
          </span>
        </template>
      </SwipeListExample>
    </div>
  </div>
</template>

<style scoped>
.swipe-list-scene { position: relative; isolation: isolate; width: 100%; display: grid; place-items: center; }
.swipe-list-scene-colored { min-height: 180px; overflow: hidden; }
.swipe-list-bands { position: absolute; z-index: -1; inset: 0; display: grid; align-content: center; gap: 17px; pointer-events: none; background: #edf0f5; }
.dark .swipe-list-bands { background: #1c212b; }
.swipe-list-band { display: flex; width: max(200%, 950px); }
.swipe-list-band-repeat { display: flex; flex: 0 0 50%; gap: 13px; padding-inline-end: 13px; box-sizing: border-box; }
.swipe-list-band-repeat span { flex: 1; height: clamp(34px, 5vw, 48px); border-radius: 99px; }
.swipe-list-band-repeat span:nth-child(3n + 1) { flex-grow: .6; }
.swipe-list-band-repeat span:nth-child(3n + 2) { flex-grow: 1.45; }
@media (prefers-reduced-motion: no-preference) {
  .swipe-list-band { animation: swipe-list-flow 23s -2s linear infinite; }
  .swipe-list-band + .swipe-list-band { animation: swipe-list-flow 28s -1s linear infinite reverse; }
}
@keyframes swipe-list-flow { to { transform: translateX(-50%); } }
.swipe-list-example { width: min(100%, 28rem); display: grid; justify-items: stretch; }
.swipe-list-example > :deep(button) { justify-self: center; }
.message-icon { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 11px; background: #365fe0; color: white; }
.message-icon-invite { background: #6c4397; }
</style>
