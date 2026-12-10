<script setup lang="ts">
import { onUnmounted, ref, shallowRef, watch } from 'vue'
import { Check, Copy } from 'lucide-vue-next'
import type { CodeLanguage, HighlightedToken } from './syntax-highlight'

const props = withDefaults(defineProps<{
  code: string
  language?: CodeLanguage
  label?: string
  iconOnly?: boolean
}>(), { language: 'vue' })
const labels: Record<CodeLanguage, string> = { vue: 'Vue', typescript: 'TypeScript', shellscript: '终端' }
const status = ref<'idle' | 'copied' | 'failed'>('idle')
const tokens = shallowRef<HighlightedToken[]>()
let timer: ReturnType<typeof setTimeout> | undefined

watch([() => props.code, () => props.language], async ([code, language], _, onCleanup) => {
  tokens.value = undefined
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
      <slot name="heading"><span>{{ label ?? labels[language] }}</span></slot>
      <button type="button" aria-label="复制代码" :title="iconOnly ? '复制代码' : undefined" @click="copy">
        <Check v-if="status === 'copied'" :size="15" aria-hidden="true" /><Copy v-else :size="15" aria-hidden="true" />
        <span role="status" :class="{ 'sr-only': iconOnly && status !== 'failed' }">{{ status === 'copied' ? '已复制' : status === 'failed' ? '请手动复制' : '复制代码' }}</span>
      </button>
    </div>
    <pre><code><template v-if="tokens"><span v-for="(token, index) in tokens" :key="index"
      class="code-token" :style="token.htmlStyle">{{ token.content }}</span></template><template v-else>{{ code }}</template></code></pre>
  </div>
</template>
