<script setup lang="ts">
import { watch } from 'vue'
import GlassSwipeListRow from './GlassSwipeListRow.vue'
import type { GlassSwipeListAction, GlassSwipeListId, GlassSwipeListItem, GlassSwipeListProps } from './swipe-list'

const props = withDefaults(defineProps<GlassSwipeListProps>(), {
  gap: 12, radius: 22, actionRadius: 18, openLabel: 'Show actions', closeLabel: 'Hide actions',
})
const emit = defineEmits<{ action: [action: GlassSwipeListAction, item: GlassSwipeListItem] }>()
const openItem = defineModel<GlassSwipeListId | null>('openItem', { default: null })

function actionsFor(item: GlassSwipeListItem) {
  return item.actions ?? props.actions ?? []
}

watch(() => openItem.value === null || props.items.some(item => item.id === openItem.value && actionsFor(item).length > 0), available => {
  if (!available) openItem.value = null
}, { immediate: true })

function setOpen(id: GlassSwipeListId, open: boolean) {
  if (open || openItem.value === id) openItem.value = open ? id : null
}

function select(action: GlassSwipeListAction, item: GlassSwipeListItem) {
  openItem.value = null
  emit('action', action, item)
}
</script>

<template>
  <ul class="glass-swipe-list" role="list" :style="{ gap: typeof gap === 'number' ? `${gap}px` : gap }">
    <GlassSwipeListRow v-for="item in items" :key="item.id" :item="item" :actions="actionsFor(item)"
      :open="openItem === item.id" :radius="radius" :action-radius="actionRadius"
      :tint="tint" :blur="blur" :live="live"
      :open-label="openLabel" :close-label="closeLabel"
      @update:open="setOpen(item.id, $event)" @action="select($event, item)">
      <template v-if="$slots.leading" #leading><slot name="leading" :item="item" /></template>
      <template v-if="$slots.trailing" #trailing><slot name="trailing" :item="item" /></template>
    </GlassSwipeListRow>
  </ul>
</template>

<style scoped>
.glass-swipe-list { display: grid; margin: 0; padding: 0; list-style: none; }
</style>
