<script setup lang="ts">
import { t } from '../locale'
import { GlassDropdownMenu } from '../../components'
import { ref } from 'vue'

const items = [
  { value: t('重命名', 'Rename'), label: t('重命名', 'Rename') },
  { value: t('创建副本', 'Duplicate'), label: t('创建副本', 'Duplicate') },
  { value: t('删除', 'Delete'), label: t('删除', 'Delete'), destructive: true },
]
const chosen = ref('')
</script>

<template>
  <div class="grid justify-items-center gap-3">
    <div class="flex flex-wrap justify-center gap-3">
      <GlassDropdownMenu surface="hybrid" :label="t('从边缘展开', 'Expand from edge')" over="edge" from="bottom" :items="items" @select="chosen = $event" />
      <GlassDropdownMenu surface="hybrid" :label="t('拉伸展开', 'Stretch to open')" :items="items" @select="chosen = $event" />
    </div>
    <p v-if="chosen" role="status">{{ t('已选择', 'Selected') }} {{ chosen }}</p>
  </div>
</template>
