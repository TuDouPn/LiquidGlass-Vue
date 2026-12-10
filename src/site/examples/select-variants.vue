<script setup lang="ts">
import { ref } from 'vue'
import { X } from 'lucide-vue-next'
import { GlassButton, GlassSelect } from '../../components'

const theme = ref<string | null>(null)
const field = ref<HTMLElement>()
const options = [
  { value: 'system', label: '跟随系统' },
  { value: 'light', label: '浅色' },
  { value: 'dark', label: '深色（暂不可用）', disabled: true },
]

function clearSelection() {
  theme.value = null
  field.value?.querySelector<HTMLElement>('[role="combobox"]')?.focus()
}
</script>

<template>
  <div class="flex w-full max-w-xs items-end gap-2">
    <div ref="field" class="min-w-0 flex-1">
      <GlassSelect v-model="theme" label="主题选项" :options="options" placeholder="请选择" />
    </div>
    <div class="size-12 shrink-0">
      <GlassButton v-if="theme !== null" size="lg" class="w-12 px-0!" aria-label="清空选择" @click="clearSelection">
        <X aria-hidden="true" />
      </GlassButton>
    </div>
  </div>
</template>
