<script setup lang="ts">
import { ref } from 'vue'
import { GlassButton, GlassSwipeList, type GlassSwipeListAction, type GlassSwipeListItem } from '../../components'
import { t } from '../locale'

defineProps<{ live?: boolean }>()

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
</script>

<template>
  <GlassSwipeList :items="items" :actions="actions" :gap="12" :radius="22"
    :tint="0.2" :blur="0.45" :live="live" :aria-label="t('通知列表', 'Notifications')"
    :open-label="t('展开操作', 'Show actions')" :close-label="t('收起操作', 'Hide actions')"
    @action="select">
    <template v-if="$slots.leading" #leading="{ item }"><slot name="leading" :item="item" /></template>
  </GlassSwipeList>
  <p class="sr-only" role="status">{{ status }}</p>
  <GlassButton v-if="items.length === 0" class="reset" size="sm" @click="reset">{{ t('恢复示例', 'Reset example') }}</GlassButton>
</template>

<style scoped>
.glass-swipe-list:not(:empty) ~ .reset { display: none; }
</style>
