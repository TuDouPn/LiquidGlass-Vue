<script setup lang="ts">
import { t } from '../locale'
import { GlassSearch, type GlassSurface } from '../../components'
import { ref } from 'vue'
import { Folder, LayoutGrid } from 'lucide-vue-next'

withDefaults(defineProps<{ surface?: GlassSurface }>(), { surface: 'hybrid' })

const selection = ref('')
const layers = [
  { value: 'apps', label: t('应用', 'Apps'), icon: LayoutGrid, items: [
    { value: 'calendar', label: t('日历', 'Calendar') },
    { value: 'notes', label: t('备忘录', 'Notes') },
  ] },
  { value: 'files', label: t('文件', 'Files'), icon: Folder, items: [
    { value: 'brief', label: t('设计方案', 'Design proposal') },
    { value: 'notes-file', label: t('会议备忘', 'Meeting memo') },
  ] },
]
</script>

<template>
  <div class="grid w-full max-w-sm gap-3">
    <GlassSearch :surface="surface" :label="t('搜索应用和文件', 'Search apps and files')" :placeholder="t('搜索日历、备忘录或会议', 'Try calendar or notes')" :layers="layers" :empty="t('没有找到匹配项', 'No matches found')"
      :on-action="item => selection = item.label" />
    <p v-if="selection" role="status">{{ t('已选择', 'Selected') }} {{ selection }}</p>
  </div>
</template>
