<script setup lang="ts">
import { computed, inject, type VNode } from 'vue'
import { tabBarKey } from './tab-bar-context'

export interface GlassTabBarPanelProps {
  /** Match one unique item in the enclosing GlassTabBar. */
  value: string
  /** Preserve the contents and their state while another panel is visible. */
  keepMounted?: boolean
}

const props = withDefaults(defineProps<GlassTabBarPanelProps>(), { keepMounted: true })
defineSlots<{ default?(props: { active: boolean }): VNode[] }>()
const bar = inject(tabBarKey)
if (!bar) throw new Error('GlassTabBarPanel requires a parent GlassTabBar')
const index = computed(() => bar.indexOf(props.value))
const active = computed(() => index.value >= 0 && props.value === bar.selected.value)
</script>

<template>
  <div v-if="index >= 0" :id="bar.panelId(index)" role="tabpanel" :aria-labelledby="bar.tabId(index)"
    class="glass-tab-bar-panel" :hidden="!active" tabindex="0">
    <slot v-if="active || keepMounted" :active="active" />
  </div>
</template>

<style scoped>
.glass-tab-bar-panel[hidden] { display: none !important; }
</style>
