<script setup lang="ts">
import { t } from '../locale'
import { GlassButton, GlassPopover, type GlassSurface } from '../../components'
import { ref } from 'vue'

withDefaults(defineProps<{ surface?: GlassSurface }>(), { surface: 'hybrid' })

const open = ref(false)
const reminder = ref('')
</script>

<template>
  <div class="grid justify-items-center gap-3">
    <GlassPopover :surface="surface" v-model="open" :label="t('设置提醒', 'Set reminder')" :trigger="t('提醒我', 'Remind me')">
      <div class="grid gap-2 p-2">
        <GlassButton :surface="surface" v-for="time in [t('一小时后', 'In one hour'), t('明天上午', 'Tomorrow morning')]" :key="time" size="sm"
          @click="reminder = time; open = false">{{ time }}</GlassButton>
      </div>
    </GlassPopover>
    <p v-if="reminder" role="status">{{ t('将在', 'Reminder: ') }}{{ reminder }}{{ t('提醒', '') }}</p>
  </div>
</template>
