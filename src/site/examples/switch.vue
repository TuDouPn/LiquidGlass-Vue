<script setup lang="ts">
import { t } from '../locale'
import { GlassSwitch } from '../../components'
import { ref } from 'vue'
const notifications = ref(true)
</script>

<template>
  <GlassSwitch v-model="notifications" :label="t('通知', 'Notifications')" :description="t('显示横幅并播放声音', 'Show a banner and play a sound')" />
</template>
