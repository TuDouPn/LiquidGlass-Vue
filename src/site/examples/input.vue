<script setup lang="ts">
import { t } from '../locale'
import { Mail } from 'lucide-vue-next'
import { GlassButton, GlassInput, type GlassSurface } from '../../components'
import { computed, ref, watch } from 'vue'

withDefaults(defineProps<{ surface?: GlassSurface }>(), { surface: 'hybrid' })

const email = ref('')
const subscribed = ref(false)
const messages = computed(() => ({
  valueMissing: t('请输入邮箱', 'Enter your email'),
  typeMismatch: t('邮箱格式有误', 'Check the email format'),
}))
watch(email, () => { subscribed.value = false })
</script>

<template>
  <form class="grid w-full min-w-0 max-w-md grid-cols-1 gap-3" @submit.prevent="subscribed = true">
    <div class="flex items-end gap-2">
      <div class="min-w-0 flex-1">
        <GlassInput :surface="surface" :clear-label="t('清空', 'Clear')" v-model="email" class="w-full" size="lg"
          :label="t('电子邮箱', 'Email')" type="email" name="email" placeholder="you@example.com" required
          autocomplete="email" inputmode="email" :maxlength="254"
          :error-messages="messages"
          @keydown.esc="!$event.isComposing && (email = '')">
          <template #start><Mail aria-hidden="true" /></template>
        </GlassInput>
      </div>
      <GlassButton type="submit" size="lg" material="tinted" class="mb-2 bg-blue-600 text-white">{{ t('订阅', 'Subscribe') }}</GlassButton>
    </div>
    <p v-if="subscribed" role="status">{{ t('订阅成功', 'Subscribed') }}</p>
  </form>
</template>
