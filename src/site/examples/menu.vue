<script setup lang="ts">
import { t } from '../locale'
import { GlassMenu, type GlassMenuEntry } from '../../components'
import { ref } from 'vue'
const choice = ref('')
const items: GlassMenuEntry[] = [
  { value: t('打开', 'Open'), label: t('打开', 'Open') },
  { value: t('重命名', 'Rename'), label: t('重命名', 'Rename') },
  { value: t('删除', 'Delete'), label: t('删除', 'Delete'), destructive: true },
]
</script>

<template>
  <div class="grid justify-items-center gap-3">
    <GlassMenu :label="t('文件菜单', 'File menu')" :items="items" @select="choice = $event" />
    <p v-if="choice" role="status">{{ t('已选择', 'Selected') }} {{ choice }}</p>
  </div>
</template>
