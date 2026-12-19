<script setup lang="ts">
import { watch } from 'vue'
import GlassSwipeListRow from './GlassSwipeListRow.vue'
import { dismissRow } from './swipe-list-motion'
import type { GlassSwipeListAction, GlassSwipeListId, GlassSwipeListItem, GlassSwipeListProps } from './swipe-list'

const props = withDefaults(defineProps<GlassSwipeListProps>(), {
  exitAnimation: 'particles',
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

function leave(row: Element, done: () => void) {
  dismissRow(row, done, props.exitAnimation)
}
</script>

<template>
  <TransitionGroup tag="ul" class="glass-swipe-list" role="list" tabindex="-1" :css="false"
    :style="{ gap: typeof gap === 'number' ? `${gap}px` : gap }" @leave="leave">
    <GlassSwipeListRow v-for="item in items" :key="item.id" :item="item" :actions="actionsFor(item)"
      :open="openItem === item.id" :radius="radius" :action-radius="actionRadius"
      :tint="tint" :blur="blur" :live="live"
      :open-label="openLabel" :close-label="closeLabel"
      @update:open="setOpen(item.id, $event)" @action="select($event, item)">
      <template v-if="$slots.leading" #leading><slot name="leading" :item="item" /></template>
      <template v-if="$slots.trailing" #trailing><slot name="trailing" :item="item" /></template>
    </GlassSwipeListRow>
  </TransitionGroup>
</template>

<style scoped>
.glass-swipe-list { display: flex; flex-direction: column; margin: 0; padding: 0; list-style: none; }
</style>
