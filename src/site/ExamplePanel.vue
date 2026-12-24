<script setup lang="ts">
import { locale, t } from './locale'
import { computed, nextTick, ref, useId, type Component } from 'vue'
import { GlassTabs, type GlassSurface } from '../components'
import { DEMO_SURFACE } from './example-code'
import CodeBlock from './CodeBlock.vue'

const props = defineProps<{ view: Component; viewProps?: Record<string, unknown>; code: string; slug: string; label: string; hasSurface?: boolean }>()

const surface = ref<GlassSurface>(DEMO_SURFACE)
const surfaces = computed(() => [
  { value: 'frosted', label: t('磨砂', 'Frosted') },
  { value: 'liquid', label: t('液态', 'Liquid') },
  { value: 'hybrid', label: t('混合', 'Hybrid') },
])
const exampleProps = computed(() => props.hasSurface ? { ...props.viewProps, surface: surface.value } : props.viewProps)
// Mirror the toolbar settings in the copyable SFC's prop defaults.
const exampleCode = computed(() => {
  if (!props.hasSurface) return props.code
  let code = props.code.replace(`surface: '${DEMO_SURFACE}'`, `surface: '${surface.value}'`)
  for (const key of ['quick', 'animatedBackground']) {
    if (props.viewProps?.[key]) code = code.replace(`${key}: false`, `${key}: true`)
  }
  return code
})

const id = useId()
const tabs = ['preview', 'code'] as const
const activeTab = ref<(typeof tabs)[number]>('preview')
const tabList = ref<HTMLElement>()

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
  <div class="example-panel">
    <div class="example-toolbar">
      <div ref="tabList" class="example-tabs" role="tablist" :aria-label="label" @keydown="tabKeys">
        <button v-for="tab in tabs" :id="id + '-tab-' + tab" :key="tab" type="button" role="tab"
          :aria-selected="activeTab === tab" :tabindex="activeTab === tab ? 0 : -1"
          :aria-controls="id + '-panel-' + tab" @click="activeTab = tab">{{ tab === 'preview' ? t('预览', 'Preview') : t('代码', 'Code') }}</button>
      </div>
      <div v-if="hasSurface || $slots.controls" class="example-toolbar-end">
        <GlassTabs v-if="hasSurface" v-model="surface" class="example-surface" size="sm"
          :options="surfaces" :label="t('玻璃材质', 'Glass surface')" />
        <slot name="controls" />
      </div>
    </div>
    <div v-show="activeTab === 'preview'" :id="id + '-panel-preview'" class="demo-stage detail-stage"
      :data-stage="slug" role="tabpanel" :aria-labelledby="id + '-tab-preview'">
      <div class="demo-backdrop" aria-hidden="true"></div>
      <div class="demo-content"><component :is="view" :key="locale" v-bind="exampleProps" /></div>
    </div>
    <div v-show="activeTab === 'code'" :id="id + '-panel-code'" class="example-code"
      role="tabpanel" :aria-labelledby="id + '-tab-code'">
      <CodeBlock v-if="activeTab === 'code'" :code="exampleCode" />
      <p v-if="activeTab === 'code' && code.includes('lucide-vue-next')" class="example-dependency">
        {{ t('图标示例使用', 'The example icons come from') }} <code>lucide-vue-next</code>{{ t('。', '.') }}
      </p>
    </div>
  </div>
</template>
