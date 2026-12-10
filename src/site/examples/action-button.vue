<script setup lang="ts">
import { GlassActionButton } from '../../components'
const deploy = () => new Promise<void>(resolve => setTimeout(resolve, 750))
</script>

<template>
  <GlassActionButton label="部署到生产环境" :action="deploy"
    pending-label="正在部署" success-label="部署完成" :reset-after="2400" />
</template>
