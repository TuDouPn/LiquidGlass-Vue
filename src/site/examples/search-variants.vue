<script setup lang="ts">
import { t } from '../locale'
import { ref } from 'vue'
import { GlassSearch } from '../../components'

const selection = ref('')
const documents = [
  { value: 'agenda', label: t('会议议程', 'Meeting agenda') },
  { value: 'notes', label: t('会议记录', 'Meeting notes') },
  { value: 'plan', label: t('项目计划', 'Project plan') },
]

async function searchFiles(query: string, signal: AbortSignal) {
  await new Promise(resolve => setTimeout(resolve, 300))
  signal.throwIfAborted()
  return documents.filter(item => item.label.includes(query))
}

const layers = [
  { value: 'apps', label: t('应用', 'Apps'), items: [{ value: 'calendar', label: t('日历', 'Calendar') }] },
  { value: 'files', label: t('文件', 'Files'), search: searchFiles },
]
</script>

<template>
  <div class="grid w-full max-w-sm gap-3">
    <GlassSearch surface="hybrid" :label="t('分层检索', 'Search by category')" :placeholder="t('试试输入「会议」', 'Try “meeting”')" :layers="layers" :empty="t('没有找到匹配项', 'No matches found')" tempo="quick"
      :on-action="item => selection = item.label" />
    <p v-if="selection" role="status">{{ t('已选择', 'Selected') }} {{ selection }}</p>
  </div>
</template>
