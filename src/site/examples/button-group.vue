<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next'
import { t } from '../locale'
import { GlassButtonGroup, type GlassSurface } from '../../components'
import { ref } from 'vue'

withDefaults(defineProps<{ surface?: GlassSurface }>(), { surface: 'hybrid' })

const actions = [
  { value: t('归档', 'Archive'), label: t('归档', 'Archive') },
  { value: t('举报', 'Report'), label: t('举报', 'Report') },
  { value: t('稍后提醒', 'Snooze'), label: t('稍后提醒', 'Snooze'), separator: true },
]
const selected = ref('')
</script>

<template>
  <div class="grid justify-items-center gap-3">
    <div class="flex flex-wrap items-center justify-center gap-2">
      <GlassButtonGroup
        :label="t('导航', 'Navigation')"
        :options="[{ value: t('返回', 'Back'), label: t('返回', 'Back'), reveal: t('返回', 'Back') }]"
        class="bg-emerald-700 text-white"
        @select="selected = $event"
      >
        <template #icon><ArrowLeft aria-hidden="true" /></template>
      </GlassButtonGroup>
      <GlassButtonGroup :surface="surface" :label="t('邮件操作', 'Email actions')" :options="actions" @select="selected = $event" />
    </div>
    <p v-if="selected" role="status">{{ t('已选择', 'Selected') }} {{ selected }}</p>
  </div>
</template>
