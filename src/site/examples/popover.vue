<script setup lang="ts">
import { GlassButton, GlassPopover } from '../../components'
import { ref } from 'vue'
const open = ref(false)
const reminder = ref('')
</script>

<template>
  <div class="grid justify-items-center gap-3">
    <GlassPopover v-model="open" label="设置提醒" trigger="提醒我">
      <div class="grid gap-2 p-2">
        <GlassButton v-for="time in ['一小时后', '明天上午']" :key="time" size="sm"
          @click="reminder = time; open = false">{{ time }}</GlassButton>
      </div>
    </GlassPopover>
    <p v-if="reminder" role="status">将在{{ reminder }}提醒</p>
  </div>
</template>
