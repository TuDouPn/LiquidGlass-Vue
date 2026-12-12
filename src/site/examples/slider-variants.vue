<script setup lang="ts">
import { t } from '../locale'
import { GlassSlider, GlassSwitch } from '../../components'
import { reactive, ref } from 'vue'

const brightness = ref(40)
const volume = ref(65)
const rollVolume = ref(true)
const optics = reactive({ restFrost: 1, lensScale: 1, refraction: 37, dispersion: 0.12 })
const controls = [
  { name: 'restFrost', label: t('静止磨砂', 'Frost at rest'), min: 0, max: 1, step: 0.01 },
  { name: 'lensScale', label: t('透镜大小', 'Lens scale'), min: 0.57, max: 1, step: 0.01 },
  { name: 'refraction', label: t('折射强度', 'Refraction'), min: 0, max: 100, step: 1 },
  { name: 'dispersion', label: t('色散强度', 'Dispersion'), min: 0, max: 1, step: 0.01 },
] as const
</script>

<template>
  <div class="grid w-full max-w-xs gap-5 py-3">
    <GlassSlider v-model="brightness" :label="t('亮度', 'Brightness')" color="#3291ff" />
    <GlassSlider v-model="volume" :label="t('音量', 'Volume')" color="#0f9b70" :step="5" :roll-value="rollVolume" />
    <GlassSwitch v-model="rollVolume" size="sm" :label="t('音量数字滚动', 'Roll the volume readout')" />

    <div class="grid gap-4 border-t border-black/10 pt-5 dark:border-white/15">
      <div v-for="control in controls" :key="control.name" class="relative">
        <GlassSlider v-model="optics[control.name]" v-bind="{ [control.name]: optics[control.name] }"
          :label="`${control.label} · ${control.name}`" :min="control.min" :max="control.max"
          :step="control.step" :show-value="false" />
        <span aria-hidden="true" class="pointer-events-none absolute top-0 right-1 text-[13px] text-neutral-600 tabular-nums dark:text-neutral-300">
          {{ optics[control.name].toFixed(control.step === 1 ? 0 : 2) }}
        </span>
      </div>
    </div>
  </div>
</template>
