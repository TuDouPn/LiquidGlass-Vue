<script setup lang="ts">
import { t } from '../locale'
import { GlassCheckbox } from '../../components'
import { ref } from 'vue'
const remember = ref(true)
</script>

<template>
  <GlassCheckbox v-model="remember" name="remember" :label="t('记住此设备', 'Remember this device')" />
</template>
