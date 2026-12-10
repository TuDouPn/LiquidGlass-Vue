<script setup lang="ts">
import { GlassSwitch } from '../../components'
import { ref } from 'vue'
const notifications = ref(true)
</script>

<template>
  <GlassSwitch v-model="notifications" label="通知" description="显示横幅并播放声音" />
</template>
