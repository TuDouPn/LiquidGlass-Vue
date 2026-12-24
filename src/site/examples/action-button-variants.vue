<script setup lang="ts">
import { t } from '../locale'
import { GlassActionButton } from '../../components'
let attempts = 0
async function publish() {
  await new Promise(resolve => setTimeout(resolve, 600))
  if (attempts++ % 2 === 0) throw new Error(t('模拟请求失败', 'Simulate request failure'))
}
</script>

<template>
  <GlassActionButton surface="hybrid" :label="t('发布更新', 'Publish update')" :action="publish" :pending-label="t('正在发布', 'Publishing')"
    :retry-label="t('发布失败，重试', 'Publish failed. Retry')" :success-label="t('发布完成', 'Published')" :reset-after="2200" />
</template>
