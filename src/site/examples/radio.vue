<script setup lang="ts">
import { ref } from 'vue'
import { GlassRadioGroup } from '../../components'
import { t } from '../locale'

const quality = ref<string | null>('high')
const options = [
  { value: 'standard', label: t('标准', 'Standard'), description: t('节省移动数据', 'Use less mobile data') },
  { value: 'high', label: t('高品质', 'High quality'), description: t('适合日常收听', 'For everyday listening') },
  { value: 'lossless', label: t('无损', 'Lossless'), description: t('建议在 Wi-Fi 下使用', 'Recommended on Wi-Fi') },
]
</script>

<template>
  <GlassRadioGroup v-model="quality" name="quality" :label="t('播放音质', 'Audio quality')" :options="options" />
</template>
