<script setup lang="ts">
import { ref } from 'vue'
import { GlassRadio, GlassRadioGroup } from '../../components'
import { t } from '../locale'

const repeat = ref<string | null>('all')
</script>

<template>
  <div style="--repeat-color: #8054d3">
    <GlassRadioGroup v-model="repeat" :label="t('循环播放', 'Repeat')" orientation="horizontal"
      color="var(--repeat-color)" size="sm">
      <GlassRadio value="off" :label="t('关闭', 'Off')" />
      <GlassRadio value="all" :label="t('列表', 'All')" />
      <GlassRadio value="one" :label="t('单曲', 'One')" disabled />
    </GlassRadioGroup>
  </div>
</template>
