<script setup lang="ts">
import { Mail } from 'lucide-vue-next'
import { GlassButton, GlassInput } from '../../components'
import { ref } from 'vue'
const email = ref('')
const subscribed = ref(false)
</script>

<template>
  <form class="grid w-full min-w-0 max-w-md grid-cols-1 gap-3" @submit.prevent="subscribed = true">
    <div class="flex items-end gap-2">
      <div class="min-w-0 flex-1">
        <GlassInput v-model="email" class="w-full" size="lg" label="电子邮箱" type="email" placeholder="you@example.com" required
          @update:model-value="subscribed = false">
          <template #start><Mail aria-hidden="true" /></template>
        </GlassInput>
      </div>
      <GlassButton type="submit" size="lg" material="tinted" class="mb-2 bg-blue-600 text-white">订阅</GlassButton>
    </div>
    <p v-if="subscribed" role="status">订阅成功</p>
  </form>
</template>
