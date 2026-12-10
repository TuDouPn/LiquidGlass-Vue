<script setup lang="ts">
import { ref } from 'vue'
import { GlassSearch } from '../../components'

const selection = ref('')
const documents = [
  { value: 'agenda', label: '会议议程' },
  { value: 'notes', label: '会议记录' },
  { value: 'plan', label: '项目计划' },
]

async function searchFiles(query: string, signal: AbortSignal) {
  await new Promise(resolve => setTimeout(resolve, 300))
  signal.throwIfAborted()
  return documents.filter(item => item.label.includes(query))
}

const layers = [
  { value: 'apps', label: '应用', items: [{ value: 'calendar', label: '日历' }] },
  { value: 'files', label: '文件', search: searchFiles },
]
</script>

<template>
  <div class="grid w-full max-w-sm gap-3">
    <GlassSearch label="分层检索" placeholder="试试输入「会议」" :layers="layers" tempo="quick"
      :on-action="item => selection = item.label" />
    <p v-if="selection" role="status">已选择 {{ selection }}</p>
  </div>
</template>
