<script setup lang="ts">
import { t } from '../locale'
import { GlassDropdownMenu, type GlassMenuEntry, type GlassSurface } from '../../components'
import { ref } from 'vue'

withDefaults(defineProps<{ surface?: GlassSurface }>(), { surface: 'hybrid' })

const chosen = ref('')
const items: GlassMenuEntry[] = [
  { value: t('重命名', 'Rename'), label: t('重命名', 'Rename') },
  { value: t('创建副本', 'Duplicate'), label: t('创建副本', 'Duplicate') },
  { value: t('删除', 'Delete'), label: t('删除', 'Delete'), destructive: true },
]
</script>

<template>
  <div class="grid justify-items-center gap-3">
    <GlassDropdownMenu :surface="surface" :label="t('选项', 'Options')" over="center" :items="items" @select="chosen = $event" />
    <p v-if="chosen" role="status">{{ t('已选择', 'Selected') }} {{ chosen }}</p>
  </div>
</template>
