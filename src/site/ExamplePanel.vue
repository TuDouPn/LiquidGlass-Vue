<script setup lang="ts">
import { locale, t } from './locale'
import { computed, nextTick, ref, useId, watch, type Component } from 'vue'
import { GlassTabs, type GlassSurface } from '../components'
import { DEMO_SURFACE, formatExample } from './example-code'
import CodeBlock from './CodeBlock.vue'
import { useNearViewport } from './near-viewport'

const props = defineProps<{ view: Component; viewProps?: Record<string, unknown>; loadSource: () => Promise<string>; slug: string; label: string; hasSurface?: boolean; deferPreview?: boolean }>()

// Match the standalone example's prop default in both the preview and copied code.
const interactive = !import.meta.env.SSR
const { target, ready, activate } = useNearViewport(!!props.deferPreview && (!interactive || location.hash !== '#examples'), 320)
const initialSurface = props.slug === 'card' ? 'frosted' : DEMO_SURFACE
const surface = ref<GlassSurface>(initialSurface)
const surfaces = computed(() => [
  { value: 'frosted', label: t('磨砂', 'Frosted') },
  { value: 'liquid', label: t('液态', 'Liquid') },
  { value: 'hybrid', label: t('混合', 'Hybrid') },
])
const exampleProps = computed(() => props.hasSurface ? { ...props.viewProps, surface: surface.value } : props.viewProps)
// ComponentView keys each panel by example, including variants. A late response
// belongs only to this instance. Keep the raw SFC so locale changes need no I/O.
const source = ref('')
const loading = ref(false)
const failed = ref(false)
async function readSource() {
  if (source.value || loading.value || failed.value) return
  loading.value = true
  try {
    source.value = await props.loadSource()
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}
function reload() {
  location.reload()
}

// Mirror the toolbar settings in the copyable SFC's prop defaults.
const exampleCode = computed(() => {
  let code = formatExample(source.value, locale.value === 'en')
  if (!props.hasSurface) return code
  code = code.replace(`surface: '${initialSurface}'`, `surface: '${surface.value}'`)
  for (const key of ['quick', 'animatedBackground']) {
    if (props.viewProps?.[key]) code = code.replace(`${key}: false`, `${key}: true`)
  }
  return code
})

const id = useId()
const tabs = ['preview', 'code'] as const
const activeTab = ref<(typeof tabs)[number]>('preview')
const tabList = ref<HTMLElement>()
watch(activeTab, tab => {
  if (tab === 'code') void readSource()
})

async function tabKeys(event: KeyboardEvent) {
  const target = event.key === 'Home' ? 'preview'
    : event.key === 'End' ? 'code'
    : event.key === 'ArrowLeft' || event.key === 'ArrowRight' ? tabs[1 - tabs.indexOf(activeTab.value)]
    : undefined
  if (!target) return
  event.preventDefault()
  activeTab.value = target
  await nextTick()
  tabList.value?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus()
}
</script>

<template>
  <div ref="target" class="example-panel" @focusin="activate">
    <div class="example-toolbar">
      <div ref="tabList" class="example-tabs" role="tablist" :aria-label="label" @keydown="tabKeys">
        <button v-for="tab in tabs" :id="id + '-tab-' + tab" :key="tab" type="button" role="tab"
          :aria-selected="activeTab === tab" :tabindex="activeTab === tab ? 0 : -1"
          :aria-controls="id + '-panel-' + tab" @pointerdown="tab === 'code' && readSource()"
          @click="activeTab = tab">{{ tab === 'preview' ? t('预览', 'Preview') : t('代码', 'Code') }}</button>
      </div>
      <div v-if="interactive && (hasSurface || $slots.controls)" class="example-toolbar-end">
        <GlassTabs v-if="hasSurface" v-model="surface" class="example-surface" size="sm"
          :options="surfaces" :label="t('玻璃材质', 'Glass surface')" />
        <slot name="controls" />
      </div>
    </div>
    <div v-show="activeTab === 'preview'" :id="id + '-panel-preview'" class="demo-stage detail-stage"
      :data-stage="slug" :data-glass-share-layout="slug === 'input' ? 'live-styles' : undefined"
      role="tabpanel" :aria-labelledby="id + '-tab-preview'">
      <div class="demo-backdrop" aria-hidden="true"></div>
      <!-- Preserve open answers, active notifications and input validation while translating. -->
      <div v-if="interactive && ready" class="demo-content">
        <component :is="view" :key="slug === 'accordion' || slug === 'toast' || slug === 'input' ? slug : locale" v-bind="exampleProps" />
      </div>
    </div>
    <div v-show="activeTab === 'code'" :id="id + '-panel-code'" class="example-code"
      role="tabpanel" :aria-labelledby="id + '-tab-code'">
      <template v-if="activeTab === 'code'">
        <div v-if="!source" class="example-loading" role="status">
          <button v-if="failed" type="button" class="text-link" @click="reload">
            {{ t('示例代码加载失败，重新加载', 'Example failed to load. Reload') }}
          </button>
          <span v-else>{{ t('正在加载示例代码…', 'Loading example…') }}</span>
        </div>
        <CodeBlock v-else :code="exampleCode" />
        <p v-if="source.includes('lucide-vue-next')" class="example-dependency">
          {{ t('图标示例使用', 'The example icons come from') }} <code>lucide-vue-next</code>{{ t('。', '.') }}
        </p>
      </template>
    </div>
  </div>
</template>
