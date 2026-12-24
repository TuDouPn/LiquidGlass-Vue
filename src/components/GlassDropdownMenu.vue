<script setup lang="ts">
import type { GlassSurface } from './upstream/glass-surface'
import GlassMenu from './GlassMenu.vue'
import type { GlassTempo } from './upstream/engine'
import type { GlassMenuEntry } from './upstream/menu-types'

defineProps<{
  surface?: GlassSurface
  label: string; items?: GlassMenuEntry[];
  over?: 'center' | 'edge'; from?: 'top' | 'bottom'; tempo?: GlassTempo;
}>()
const emit = defineEmits<{ select: [value: string] }>()
</script>

<template>
  <GlassMenu :surface="surface" :label="label" :items="items" :over="over" :from="from" :tempo="tempo" mode="dropdown" @select="emit('select', $event)">
    <template v-if="$slots.anchor" #anchor="scope"><slot name="anchor" v-bind="scope" /></template>
    <template v-if="$slots.trigger" #trigger><slot name="trigger" /></template>
    <template v-if="$slots.default" #default><slot /></template>
  </GlassMenu>
</template>
