<script setup lang="ts">
import { GlassSwitch } from '../../components'
import { ref } from 'vue'

const notifications = ref(true)
const sounds = ref(false)
</script>

<template>
  <div class="grid gap-4">
    <GlassSwitch v-model="notifications" label="通知" description="显示通知横幅" />
    <GlassSwitch v-model="sounds" label="声音" color="#6d49d9" />
  </div>
</template>
