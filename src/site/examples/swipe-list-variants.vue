<script setup lang="ts">
import { ref, watch } from 'vue'
import { Disc3, Headphones, Play, RotateCcw } from 'lucide-vue-next'
import { GlassButton, GlassSurfaceProvider, GlassSelect, GlassSwipeList, type GlassSwipeListExitAnimation, type GlassSwipeListId, type GlassSurface } from '../../components'
import { t } from '../locale'

withDefaults(defineProps<{ surface?: GlassSurface }>(), { surface: 'hybrid' })

const exitAnimation = ref<GlassSwipeListExitAnimation>('liquid')
const animations = [
  { value: 'liquid', label: t('液态溶解', 'Liquid dissolve') },
  { value: 'particles', label: t('光感粒子', 'Light particles') },
  { value: 'slide', label: t('惯性滑出', 'Slide away') },
  { value: 'scale', label: t('缩放淡出', 'Shrink and fade') },
  { value: 'fold', label: t('折叠收起', 'Fold up') },
]

const messages = [
  { id: 1, title: t('新歌上线', 'New release'), description: t('Mira 发布了《Blue Hour》。', 'Mira released “Blue Hour”.') },
  { id: 2, title: t('为你推荐', 'Made for you'), description: t('来听听今天的私人电台。', 'Your daily mix is ready.') },
]
const items = ref(messages)
const actions = [{ id: 'delete', label: t('删除', 'Delete'), color: '#cc3648' }]

function remove(id: GlassSwipeListId) {
  items.value = items.value.filter(item => item.id !== id)
}

function reset() {
  items.value = messages
}

watch(exitAnimation, reset)
</script>

<template>
  <div class="exit-preview">
    <div class="exit-controls">
      <GlassSelect surface="hybrid" v-model="exitAnimation" compact :options="animations" :label="t('退场动画', 'Exit animation')" />
      <GlassButton surface="hybrid" size="sm" :swell="false" @click="items.length ? remove(items[0].id) : reset()">
        <component :is="items.length ? Play : RotateCcw" :size="14" aria-hidden="true" />
        {{ items.length ? t('播放退场', 'Play exit') : t('恢复示例', 'Reset') }}
      </GlassButton>
    </div>
    <GlassSurfaceProvider :surface="surface">
      <GlassSwipeList :items="items" :actions="actions" :exit-animation="exitAnimation"
        :aria-label="t('音乐通知', 'Music notifications')" :radius="20"
        :open-label="t('展开操作', 'Show actions')" :close-label="t('收起操作', 'Hide actions')"
        @action="(_, item) => remove(item.id)">
        <template #leading="{ item }">
          <span class="art" :class="{ mix: item.id === 2 }">
            <component :is="item.id === 1 ? Disc3 : Headphones" :size="22" aria-hidden="true" />
          </span>
        </template>
      </GlassSwipeList>
    </GlassSurfaceProvider>
    <p v-if="!items.length" class="empty" role="status">{{ t('暂无通知', 'No notifications') }}</p>
  </div>
</template>

<style scoped>
.exit-preview { width: min(100%, 28rem); min-height: 256px; padding-block: 16px; }
.exit-controls { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin: 0 14px 22px; }
.exit-controls > button { gap: 6px; }
.art { display: grid; place-items: center; width: 40px; height: 40px; color: white; border-radius: 12px; background: linear-gradient(140deg, #619efa, #333fb1); }
.art.mix { background: linear-gradient(140deg, #e78b57, #be3368); }
.empty { text-align: center; opacity: .7; margin-top: 48px; }
.glass-swipe-list:not(:empty) + .empty { display: none; }
</style>
