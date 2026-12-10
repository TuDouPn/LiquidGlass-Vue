import { name as packageName, version } from '../../package.json'

export { packageName }
export const archiveName = `${packageName.replace(/^@/, '').replace('/', '-')}-${version}.tgz`

export const installCommands = {
  pnpm: `pnpm add ${packageName}`,
  npm: `npm install ${packageName}`,
  yarn: `yarn add ${packageName}`,
  bun: `bun add ${packageName}`,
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
