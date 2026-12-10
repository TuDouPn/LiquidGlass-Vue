<script setup lang="ts">
import { GlassButtonGroup } from '../../components'
import { ref } from 'vue'

const messageActions = [
  { value: '归档', label: '归档', reveal: '归档邮件' },
  { value: '举报', label: '举报', reveal: '举报邮件' },
  { value: '稍后提醒', label: '稍后提醒', separator: true },
]
const selected = ref('')
</script>

<template>
  <div class="grid justify-items-center gap-3">
    <GlassButtonGroup label="纵向邮件操作" orientation="vertical" :options="messageActions" @select="selected = $event" />
    <p v-if="selected" role="status">已选择 {{ selected }}</p>
  </div>
</template>
