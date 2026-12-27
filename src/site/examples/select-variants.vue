<script setup lang="ts">
import { t } from '../locale'
import { ref } from 'vue'
import { Monitor, Moon, SearchX, Sun, X } from 'lucide-vue-next'
import { GlassButton, GlassSelect, type GlassSurface } from '../../components'

withDefaults(defineProps<{ surface?: GlassSurface }>(), { surface: 'hybrid' })

const theme = ref<string | null>(null)
const field = ref<HTMLElement>()
const options = [
  { value: 'system', label: t('跟随系统', 'System'), icon: Monitor, note: t('根据设备外观自动切换', 'Match this device'), keywords: ['auto', 'xitong'] },
  { value: 'light', label: t('浅色', 'Light'), icon: Sun, note: t('始终使用浅色背景', 'Always use light colors'), keywords: ['day', 'qianse'] },
  { value: 'dark', label: t('深色', 'Dark'), icon: Moon, note: t('暂不可用', 'Unavailable'), disabled: true },
]

function clearSelection() {
  theme.value = null
  field.value?.querySelector<HTMLElement>('[role="combobox"]')?.focus()
}
</script>

<template>
  <div class="flex w-full max-w-xs items-end gap-2">
    <div ref="field" class="min-w-0 flex-1">
      <GlassSelect :surface="surface" v-model="theme" :label="t('主题选项', 'Theme options')" :options="options"
        :placeholder="t('请选择', 'Select a theme')" :search="t('试试「设备」或 qianse', 'Try “device” or “day”')">
        <template #option="{ option, selected }">
          <span class="flex min-w-0 items-center gap-3">
            <component :is="option.icon" :size="18" aria-hidden="true" class="shrink-0" :class="{ 'text-blue-500': selected }" />
            <span class="flex min-w-0 flex-col">
              <span>{{ option.label }}</span>
              <span class="text-xs font-normal opacity-70">{{ option.note }}</span>
            </span>
          </span>
        </template>
        <template #empty="{ query }">
          <span class="flex flex-col items-center gap-2">
            <SearchX :size="20" aria-hidden="true" />
            <span class="max-w-full break-all">{{ t('找不到匹配的主题', 'No theme matches') }} “{{ query }}”</span>
          </span>
        </template>
      </GlassSelect>
    </div>
    <div class="size-12 shrink-0">
      <GlassButton :surface="surface" v-if="theme !== null" size="lg" class="w-12 px-0!" :aria-label="t('清空选择', 'Clear selection')" @click="clearSelection">
        <X aria-hidden="true" />
      </GlassButton>
    </div>
  </div>
</template>
