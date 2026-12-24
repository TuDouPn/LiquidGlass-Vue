<script setup lang="ts">
import { ref } from 'vue'
import { Mail, Package } from 'lucide-vue-next'
import { GlassButton, GlassSurfaceProvider, GlassSwipeList, type GlassSwipeListAction, type GlassSwipeListItem, type GlassSurface } from '../../components'
import { t } from '../locale'

withDefaults(defineProps<{ animatedBackground?: boolean; surface?: GlassSurface }>(), { surface: 'hybrid', animatedBackground: false })

const messages: GlassSwipeListItem[] = [
  { id: 'parcel', title: t('包裹已送达', 'Package delivered'), description: t('可前往楼下自提柜取件。', 'Pick it up at the parcel locker.') },
  { id: 'invite', title: t('新的活动邀请', 'New invitation'), description: t('周六上午一起去看展。', 'Join us at the gallery on Saturday.') },
]
const items = ref(messages)
const actions: GlassSwipeListAction[] = [
  { id: 'archive', label: t('归档', 'Archive'), tint: 0.18, radius: 22 },
  { id: 'clear', label: t('清除', 'Clear'), material: 'clear', color: '#ee9aa8', tint: 0.22, radius: 14 },
]
const status = ref('')

function select(action: GlassSwipeListAction, item: GlassSwipeListItem) {
  items.value = items.value.filter(message => message.id !== item.id)
  status.value = `${action.id === 'archive' ? t('已归档', 'Archived') : t('已清除', 'Cleared')} · ${item.title}`
}

function reset() {
  items.value = messages
  status.value = ''
}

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
      <GlassSurfaceProvider :surface="surface">
        <GlassSwipeList :items="items" :actions="actions" :gap="12" :radius="22"
          :tint="0.2" :blur="0.45" :live="animatedBackground" :aria-label="t('通知列表', 'Notifications')"
          :open-label="t('展开操作', 'Show actions')" :close-label="t('收起操作', 'Hide actions')"
          @action="select">
          <template #leading="{ item }">
            <span class="message-icon" :class="{ 'message-icon-invite': item.id === 'invite' }">
              <component :is="item.id === 'parcel' ? Package : Mail" :size="19" aria-hidden="true" />
            </span>
          </template>
        </GlassSwipeList>
      </GlassSurfaceProvider>
      <p class="sr-only" role="status">{{ status }}</p>
      <GlassButton :surface="surface" v-if="items.length === 0" class="reset" size="sm" @click="reset">{{ t('恢复示例', 'Reset example') }}</GlassButton>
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
.swipe-list-example > button { justify-self: center; }
.glass-swipe-list:not(:empty) ~ .reset { display: none; }
.message-icon { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 11px; background: #365fe0; color: white; }
.message-icon-invite { background: #6c4397; }
</style>
