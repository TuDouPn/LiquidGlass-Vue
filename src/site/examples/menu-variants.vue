<script setup lang="ts">
import { t } from '../locale'
import { GlassMenu, type GlassMenuEntry } from '../../components'
import { ref } from 'vue'

const choice = ref('')
const items: GlassMenuEntry[] = [
  { value: t('重命名', 'Rename'), label: t('重命名', 'Rename') },
  { value: t('移动到', 'Move to'), label: t('移动到', 'Move to'), items: [
    { value: t('归档', 'Archive'), label: t('归档', 'Archive') },
    { value: t('收藏', 'Favorite'), label: t('收藏', 'Favorite') },
  ] },
  { value: t('删除', 'Delete'), label: t('删除', 'Delete'), disabled: true },
]
</script>

<template>
  <div class="grid justify-items-center gap-3">
    <div class="flex flex-wrap justify-center gap-3">
      <GlassMenu :label="t('文件菜单', 'File menu')" :items="items" @select="choice = $event" />
      <GlassMenu :label="t('向上展开', 'Open upward')" :items="items" side="top" @select="choice = $event" />
    </div>
    <p v-if="choice" role="status">{{ t('已选择', 'Selected') }} {{ choice }}</p>
  </div>
</template>
