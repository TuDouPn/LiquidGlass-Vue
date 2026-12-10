<script setup lang="ts">
import { GlassCheckbox } from '../../components'
import { ref } from 'vue'
const remember = ref(true)
</script>

<template>
  <GlassCheckbox v-model="remember" name="remember" label="记住此设备" />
</template>
