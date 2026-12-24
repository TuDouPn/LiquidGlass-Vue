<script setup lang="ts">
import { t } from '../locale'
import { ref } from 'vue'
import { X } from 'lucide-vue-next'
import { GlassButton, GlassSelect, type GlassSurface } from '../../components'

withDefaults(defineProps<{ surface?: GlassSurface }>(), { surface: 'hybrid' })

const theme = ref<string | null>(null)
const field = ref<HTMLElement>()
const options = [
  { value: 'system', label: t('跟随系统', 'System') },
  { value: 'light', label: t('浅色', 'Light') },
  { value: 'dark', label: t('深色（暂不可用）', 'Dark (unavailable)'), disabled: true },
]

function clearSelection() {
  theme.value = null
  field.value?.querySelector<HTMLElement>('[role="combobox"]')?.focus()
}
</script>

<template>
  <div class="flex w-full max-w-xs items-end gap-2">
    <div ref="field" class="min-w-0 flex-1">
      <GlassSelect :surface="surface" v-model="theme" :label="t('主题选项', 'Theme options')" :options="options" :placeholder="t('请选择', 'Select a theme')" />
    </div>
    <div class="size-12 shrink-0">
      <GlassButton surface="hybrid" v-if="theme !== null" size="lg" class="w-12 px-0!" :aria-label="t('清空选择', 'Clear selection')" @click="clearSelection">
        <X aria-hidden="true" />
      </GlassButton>
    </div>
  </div>
</template>
