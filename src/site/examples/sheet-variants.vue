<script setup lang="ts">
import { computed, ref, type Component } from 'vue'
import { AudioLines, Disc3, Download, Heart, ListMusic, Radio } from 'lucide-vue-next'
import {
  GlassButton, GlassSelect, GlassSheet, GlassSlider, GlassSurfaceProvider, GlassSwipeList,
  type GlassSwipeListAction, type GlassSwipeListExitAnimation, type GlassSwipeListId, type GlassSwipeListItem,
} from '../../components'
import { t } from '../locale'

const open = ref(false)
const speed = ref(1)
const transparency = ref(15)
const exitAnimation = ref<GlassSwipeListExitAnimation>('liquid')
const animations = [
  { value: 'liquid', label: t('液态溶解', 'Liquid dissolve') },
  { value: 'particles', label: t('光感粒子', 'Light particles') },
  { value: 'slide', label: t('惯性滑出', 'Slide away') },
  { value: 'scale', label: t('缩放淡出', 'Shrink and fade') },
  { value: 'fold', label: t('折叠收起', 'Fold up') },
]
const heights = [0.5]
type Notice = { title: string; description: string; icon: Component; color: string; time: string }
const notices: Record<string, Notice> = {
  release: {
    icon: Disc3, color: '#365ad4', time: t('刚刚', 'Just now'),
    title: t('新歌上线', 'New release'),
    description: t('Mira 发布了新单曲《Blue Hour》。', 'Mira just released a new single, “Blue Hour”.'),
  },
  playlist: {
    icon: ListMusic, color: '#8750c9', time: t('12 分钟前', '12 min ago'),
    title: t('协作歌单有更新', 'Playlist update'),
    description: t('林夏在「下班路上」添加了 3 首歌。', 'Lin added 3 songs to “On the Way Home”.'),
  },
  download: {
    icon: Download, color: '#008675', time: t('1 小时前', '1 hr ago'),
    title: t('下载完成', 'Download complete'),
    description: t('「周末出逃」的 18 首歌已可离线播放。', 'All 18 songs in “Weekend Getaway” are ready offline.'),
  },
  live: {
    icon: Radio, color: '#ce5726', time: t('3 小时前', '3 hr ago'),
    title: t('演出提醒', 'Live tonight'),
    description: t('南岸乐队不插电专场今晚 8 点开播。', 'Southbank Unplugged starts at 8 PM.'),
  },
  saved: {
    icon: Heart, color: '#d13f73', time: t('昨天', 'Yesterday'),
    title: t('歌单被收藏', 'Playlist saved'),
    description: t('阿禾收藏了你的歌单「雨后散步」。', 'Ahe saved your playlist “After the Rain”.'),
  },
  recap: {
    icon: AudioLines, color: '#466187', time: t('2 天前', '2 days ago'),
    title: t('每周听歌报告', 'Your week in music'),
    description: t('上周你听了 86 首歌，播放次数最多的是《Seagrass》。', 'You played 86 songs last week. “Seagrass” was your top track.'),
  },
}
const visible = ref(Object.keys(notices))
const initialUnread = () => new Set<GlassSwipeListId>(['release', 'playlist'])
const unread = ref(initialUnread())
const markRead = { id: 'read', label: t('标为已读', 'Mark read'), color: '#2263d2' }
const markUnread = { id: 'unread', label: t('标为未读', 'Mark unread'), color: '#2263d2' }
const remove = { id: 'delete', label: t('删除', 'Delete'), color: '#cc3648' }
const items = computed(() => visible.value.map(id => ({
  id, ...notices[id], actions: [unread.value.has(id) ? markRead : markUnread, remove],
})))

function select(action: GlassSwipeListAction, { id }: GlassSwipeListItem) {
  if (action.id === 'delete') {
    visible.value = visible.value.filter(key => key !== id)
    unread.value.delete(id)
  } else if (action.id === 'unread') unread.value.add(id)
  else unread.value.delete(id)
}

function showNotifications() {
  if (!visible.value.length) {
    visible.value = Object.keys(notices)
    unread.value = initialUnread()
  }
  open.value = true
}
</script>

<template>
  <div class="sheet-settings">
    <GlassSlider v-model="speed" size="sm" :min="0.5" :max="3" :step="0.25"
      :label="t('开合速度（倍）', 'Open and close speed (×)')" />
    <GlassSlider v-model="transparency" size="sm" :label="t('玻璃透明度（%）', 'Glass transparency (%)')" />
    <div class="exit-choice">
      <span>{{ t('通知退场动画', 'Notification exit') }}</span>
      <GlassSelect surface="hybrid" v-model="exitAnimation" compact :options="animations" :label="t('通知退场动画', 'Notification exit')" />
    </div>
    <GlassButton surface="hybrid" :swell="false" aria-haspopup="dialog" :aria-expanded="open" @click="showNotifications">
      {{ t('查看通知', 'View notifications') }}
    </GlassButton>
  </div>
  <GlassSurfaceProvider surface="liquid">
    <GlassSheet v-model="open" class="music-inbox" :title="t('通知中心', 'Notifications')" :show-close="false"
      :snap-points="heights" :tint="(100 - transparency) / 100" :speed="speed">
      <GlassSwipeList class="notices" :items="items" :aria-label="t('音乐通知', 'Music notifications')"
        :exit-animation="exitAnimation" :radius="20" :gap="10" :tint="0.36" :blur="2"
        :open-label="t('展开操作', 'Show actions')" :close-label="t('收起操作', 'Hide actions')" @action="select">
        <template #leading="{ item }">
          <span class="art" :style="{ '--ink': notices[item.id].color }" aria-hidden="true">
            <component :is="notices[item.id].icon" :size="22" />
          </span>
        </template>
        <template #trailing="{ item }">
          <small class="time">
            <span v-if="unread.has(item.id)" class="unread" role="img" :aria-label="t('未读', 'Unread')"></span>
            {{ notices[item.id].time }}
          </small>
        </template>
      </GlassSwipeList>
      <p v-if="!items.length" class="empty" role="status">{{ t('暂无通知', 'No notifications') }}</p>
    </GlassSheet>
  </GlassSurfaceProvider>
</template>

<style scoped>
.sheet-settings { display: grid; gap: 20px; width: min(100%, 280px); }
.sheet-settings > button { justify-self: center; }
.exit-choice { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 14px; }
:global(.music-inbox .glass-sheet-heading) { padding-bottom: 2px; }
.notices { margin-inline: -14px; padding-block: 8px; }
.notices :deep(.glass-swipe-card) {
  display: grid; grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 4px 12px; padding: 14px; --glass-card-shadow: 0 2px 8px #1015270c;
}
.notices :deep(.glass-swipe-leading) { grid-row: 1 / 3; }
.notices :deep(.glass-swipe-copy) { display: contents; }
.notices :deep(.glass-swipe-copy p) { grid-column: 2 / -1; }
.notices :deep(.glass-swipe-trailing) { grid-area: 1 / 3; }
/* Keep the disclosure in the tab order and show keyboard focus on the whole notification. */
.notices :deep(.glass-swipe-toggle) { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); }
.notices :deep(.glass-swipe-card:has(.glass-swipe-toggle:focus-visible)) { outline: 2px solid #3291ff; outline-offset: -2px; }
.art {
  display: grid; place-items: center; width: 42px; height: 42px; border-radius: 13px; color: white;
  background: linear-gradient(145deg, #ffffff40, transparent 52%, #12053942), var(--ink);
}
.time { display: flex; align-items: center; gap: 6px; font-size: 12px; color: color-mix(in srgb, currentColor 68%, transparent); }
.unread { width: 7px; height: 7px; border-radius: 50%; background: #3087ff; }
.empty { margin: 15% auto; text-align: center; opacity: .7; }
.notices:not(:empty) + .empty { display: none; }
</style>
