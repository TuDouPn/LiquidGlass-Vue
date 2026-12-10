<script setup lang="ts">
import { GlassDropdownMenu } from '../../components'
import { ref } from 'vue'

const items = [
  { value: '重命名', label: '重命名' },
  { value: '创建副本', label: '创建副本' },
  { value: '删除', label: '删除', destructive: true },
]
const chosen = ref('')
</script>

<template>
  <div class="grid justify-items-center gap-3">
    <div class="flex flex-wrap justify-center gap-3">
      <GlassDropdownMenu label="从边缘展开" over="edge" from="bottom" :items="items" @select="chosen = $event" />
      <GlassDropdownMenu label="拉伸展开" :items="items" @select="chosen = $event" />
    </div>
    <p v-if="chosen" role="status">已选择 {{ chosen }}</p>
  </div>
</template>
