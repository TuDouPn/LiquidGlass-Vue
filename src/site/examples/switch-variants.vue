<script setup lang="ts">
import { t } from '../locale'
import { GlassSwitch } from '../../components'
import { ref } from 'vue'

const notifications = ref(true)
const sounds = ref(false)
</script>

<template>
  <div class="grid gap-4">
    <GlassSwitch v-model="notifications" :label="t('通知', 'Notifications')" :description="t('显示通知横幅', 'Show a notification banner')" />
    <GlassSwitch v-model="sounds" :label="t('声音', 'Sound')" color="#6d49d9" />
  </div>
</template>
