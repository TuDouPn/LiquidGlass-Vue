<script setup lang="ts">
import { GlassButtonGroup } from '../../components'
import { ref } from 'vue'
const actions = [
  { value: '归档', label: '归档' },
  { value: '举报', label: '举报' },
  { value: '稍后提醒', label: '稍后提醒', separator: true },
]
const selected = ref('')
</script>

<template>
  <div class="grid justify-items-center gap-3">
    <GlassButtonGroup label="邮件操作" :options="actions" @select="selected = $event" />
    <p v-if="selected" role="status">已选择 {{ selected }}</p>
  </div>
</template>
