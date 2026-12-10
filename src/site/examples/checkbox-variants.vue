<script setup lang="ts">
import { GlassCheckbox } from '../../components'
import { ref } from 'vue'

const remember = ref(true)
const subscribe = ref(false)
</script>

<template>
  <div class="grid gap-4">
    <GlassCheckbox v-model="remember" name="remember" label="记住此设备" />
    <GlassCheckbox v-model="subscribe" name="subscribe" label="接收产品更新" shape="circle" color="#7050d2" />
  </div>
</template>
