<script setup lang="ts">
import { GlassActionButton } from '../../components'
let attempts = 0
async function publish() {
  await new Promise(resolve => setTimeout(resolve, 600))
  if (attempts++ % 2 === 0) throw new Error('模拟请求失败')
}
</script>

<template>
  <GlassActionButton label="发布更新" :action="publish" pending-label="正在发布"
    retry-label="发布失败，重试" success-label="发布完成" :reset-after="2200" />
</template>
