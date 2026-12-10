<script setup lang="ts">
import { t } from '../locale'
import { GlassCheckbox } from '../../components'
import { ref } from 'vue'

const remember = ref(true)
const subscribe = ref(false)
</script>

<template>
  <div class="grid gap-4">
    <GlassCheckbox v-model="remember" name="remember" :label="t('记住此设备', 'Remember this device')" />
    <GlassCheckbox v-model="subscribe" name="subscribe" :label="t('接收产品更新', 'Receive product updates')" shape="circle" color="#7050d2" />
  </div>
</template>
