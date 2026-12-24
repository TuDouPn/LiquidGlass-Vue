<script setup lang="ts">
import { t } from '../locale'
import { Mail } from 'lucide-vue-next'
import { GlassButton, GlassInput, type GlassSurface } from '../../components'
import { ref } from 'vue'

withDefaults(defineProps<{ surface?: GlassSurface }>(), { surface: 'hybrid' })

const email = ref('')
const subscribed = ref(false)
</script>

<template>
  <form class="grid w-full min-w-0 max-w-md grid-cols-1 gap-3" @submit.prevent="subscribed = true">
    <div class="flex items-end gap-2">
      <div class="min-w-0 flex-1">
        <GlassInput :surface="surface" :clear-label="t('清空', 'Clear')" v-model="email" class="w-full" size="lg" :label="t('电子邮箱', 'Email')" type="email" placeholder="you@example.com" required
          @update:model-value="subscribed = false">
          <template #start><Mail aria-hidden="true" /></template>
        </GlassInput>
      </div>
      <GlassButton type="submit" size="lg" material="tinted" class="mb-2 bg-blue-600 text-white">{{ t('订阅', 'Subscribe') }}</GlassButton>
    </div>
    <p v-if="subscribed" role="status">{{ t('订阅成功', 'Subscribed') }}</p>
  </form>
</template>
