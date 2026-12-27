<script setup lang="ts">
import { ref, watch } from 'vue'
import { GlassButton, GlassInput, type GlassSurface } from '../../components'
import { t } from '../locale'

withDefaults(defineProps<{ surface?: GlassSurface }>(), { surface: 'hybrid' })

const username = ref('')
const result = ref<'taken' | 'available'>()
const shown = ref(false)
watch(username, () => { result.value = undefined })

function checkName() {
  result.value = username.value.toLowerCase() === 'alex' ? 'taken' : 'available'
}
</script>

<template>
  <form class="grid w-full max-w-xs gap-3" @submit.prevent="checkName">
    <GlassInput v-model="username" :surface="surface" class="w-full"
      name="username" autocomplete="username" placeholder="alex" required pattern="[A-Za-z0-9_]{3,16}"
      :label="t('用户名', 'Username')" :clear-label="t('清空', 'Clear')"
      :error-messages="{
        valueMissing: t('请输入用户名', 'Enter a username'),
        patternMismatch: t('请输入 3 至 16 位字母、数字或下划线', 'Use 3–16 letters, digits or underscores'),
      }"
      :error="result === 'taken' ? t('该用户名已被占用', 'That username is taken') : undefined"
      :error-hide-after="0" @error-shown-change="shown = $event" />
    <div class="min-h-14 text-center text-sm">
      <p v-if="result === 'available'" role="status">{{ t('该用户名可用', 'That username is available') }}</p>
      <p v-else-if="!shown">{{ t('试试 alex，查看用户名被占用时的提示。', 'Try alex to see the message for a taken username.') }}</p>
    </div>
    <GlassButton type="submit" :surface="surface" class="justify-self-center">{{ t('检查用户名', 'Check username') }}</GlassButton>
  </form>
</template>
