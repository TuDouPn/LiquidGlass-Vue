<script setup lang="ts">
import { t } from '../locale'
import { GlassButton, GlassDialog } from '../../components'
import { ref } from 'vue'
const open = ref(false)
</script>

<template>
  <GlassButton surface="hybrid" @click="open = true">{{ t('春季发布', 'Spring release') }}</GlassButton>
  <GlassDialog v-model="open" :title="t('春季发布', 'Spring release')" :description="t('新版本预览即将开始。', 'The preview of the new release starts soon.')" :confirm-label="t('知道了', 'Got it')" />
</template>
