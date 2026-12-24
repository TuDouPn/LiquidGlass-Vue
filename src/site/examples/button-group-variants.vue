<script setup lang="ts">
import { t } from '../locale'
import { GlassButtonGroup, type GlassSurface } from '../../components'
import { ref } from 'vue'

withDefaults(defineProps<{ surface?: GlassSurface }>(), { surface: 'hybrid' })

const messageActions = [
  { value: t('归档', 'Archive'), label: t('归档', 'Archive'), reveal: t('归档邮件', 'Archive email') },
  { value: t('举报', 'Report'), label: t('举报', 'Report'), reveal: t('举报邮件', 'Report email') },
  { value: t('稍后提醒', 'Remind me later'), label: t('稍后提醒', 'Remind me later'), separator: true },
]
const selected = ref('')
</script>

<template>
  <div class="grid justify-items-center gap-3">
    <GlassButtonGroup :surface="surface" :label="t('纵向邮件操作', 'Vertical email actions')" orientation="vertical" :options="messageActions" @select="selected = $event" />
    <p v-if="selected" role="status">{{ t('已选择', 'Selected') }} {{ selected }}</p>
  </div>
</template>
