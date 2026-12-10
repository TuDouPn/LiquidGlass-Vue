import { name as packageName, version } from '../../package.json'

export { packageName }
export const archiveName = `${packageName}-${version}.tgz`
const archivePath = `../LiquidGlass/${archiveName}`

export const installCommands = {
  pnpm: `pnpm add ${archivePath}`,
  npm: `npm install ${archivePath}`,
  yarn: `yarn add ${packageName}@file:${archivePath}`,
  bun: `bun add ${archivePath}`,
}

export const toolbarExample = `<script setup lang="ts">
import { ref } from 'vue'
import { GlassButton, GlassTabs } from '${packageName}'
import '${packageName}/style.css'

const view = ref('week')
const savedView = ref('')
const options = [
  { value: 'week', label: '周' },
  { value: 'month', label: '月' },
]
</script>

<template>
  <GlassTabs v-model="view" :options="options" label="时间范围" />
  <GlassButton @click="savedView = view">
    {{ savedView === view ? '已保存' : '保存' }}
  </GlassButton>
</template>`
