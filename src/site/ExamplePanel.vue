<script setup lang="ts">
import { locale, t } from './locale'
import { nextTick, ref, useId, type Component } from 'vue'
import CodeBlock from './CodeBlock.vue'

defineProps<{ view: Component; viewProps?: Record<string, unknown>; code: string; filename: string; slug: string; label: string }>()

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
      <div class="example-toolbar-end">
        <code class="example-filename">{{ filename }}</code>
        <slot name="controls" />
      </div>
    </div>
    <div v-show="activeTab === 'preview'" :id="id + '-panel-preview'" class="demo-stage detail-stage"
      :data-stage="slug" role="tabpanel" :aria-labelledby="id + '-tab-preview'">
      <div class="demo-backdrop" aria-hidden="true"></div>
      <div class="demo-content"><component :is="view" :key="locale" v-bind="viewProps" /></div>
    </div>
    <div v-show="activeTab === 'code'" :id="id + '-panel-code'" class="example-code"
      role="tabpanel" :aria-labelledby="id + '-tab-code'">
      <CodeBlock v-if="activeTab === 'code'" :code="code" />
      <p v-if="activeTab === 'code' && code.includes('lucide-vue-next')" class="example-dependency">
        {{ t('图标示例使用', 'The example icons come from') }} <code>lucide-vue-next</code>{{ t('。', '.') }}
      </p>
    </div>
  </div>
</template>
