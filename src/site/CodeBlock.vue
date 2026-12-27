<script setup lang="ts">
import { t } from './locale'
import { onUnmounted, ref, shallowRef, watch } from 'vue'
import { Check, Copy } from 'lucide-vue-next'
import type { CodeLanguage, HighlightedToken } from './syntax-highlight'

const props = withDefaults(defineProps<{
  code: string
  language?: CodeLanguage | 'text'
  label?: string
  iconOnly?: boolean
  highlights?: Record<string, HighlightedToken[]>
}>(), { language: 'vue' })
const labels = { vue: 'Vue', typescript: 'TypeScript' }
const status = ref<'idle' | 'copied' | 'failed'>('idle')
const tokens = shallowRef<HighlightedToken[]>()
let timer: ReturnType<typeof setTimeout> | undefined

watch([() => props.code, () => props.language, () => props.highlights], async ([code, language, highlights], _, onCleanup) => {
  tokens.value = undefined
  if (import.meta.env.SSR || language === 'text') return
  if (highlights?.[code]) {
    tokens.value = highlights[code]
    return
  }
  let current = true
  onCleanup(() => { current = false })
  try {
    const { highlightSnippet } = await import('./syntax-highlight')
    if (!current) return
    const highlighted = await highlightSnippet(code, language)
    if (current) tokens.value = highlighted
  } catch {
    // The plain code stays readable if highlighting cannot load.
  }
}, { immediate: true })

async function copy() {
  clearTimeout(timer)
  try {
    await navigator.clipboard.writeText(props.code)
    status.value = 'copied'
  } catch {
    status.value = 'failed'
  }
  timer = setTimeout(() => { status.value = 'idle' }, 2500)
}

watch(() => props.code, () => { status.value = 'idle' })
onUnmounted(() => clearTimeout(timer))
</script>

<template>
  <div class="code-block">
    <div class="code-head">
      <slot name="heading"><span>{{ label ?? (language === 'text' ? t('纯文本', 'Plain text') : language === 'shellscript' ? t('终端', 'Terminal') : labels[language]) }}</span></slot>
      <button type="button" :aria-label="t('复制代码', 'Copy code')" :title="iconOnly ? t('复制代码', 'Copy code') : undefined" @click="copy">
        <Check v-if="status === 'copied'" :size="15" aria-hidden="true" /><Copy v-else :size="15" aria-hidden="true" />
        <span role="status" :class="{ 'sr-only': iconOnly && status !== 'failed' }">{{ status === 'copied' ? t('已复制', 'Copied') : status === 'failed' ? t('请手动复制', 'Copy manually') : t('复制代码', 'Copy code') }}</span>
      </button>
    </div>
    <pre><code><template v-if="tokens"><span v-for="(token, index) in tokens" :key="index"
      class="code-token" :style="token.htmlStyle">{{ token.content }}</span></template><template v-else>{{ code }}</template></code></pre>
  </div>
</template>
