<script setup lang="ts">
import { t } from '../locale'
import { GlassActionButton, type GlassSurface } from '../../components'

withDefaults(defineProps<{ surface?: GlassSurface }>(), { surface: 'hybrid' })

const deploy = () => new Promise<void>(resolve => setTimeout(resolve, 750))
</script>

<template>
  <GlassActionButton :surface="surface" :label="t('部署到生产环境', 'Deploy to production')" :action="deploy"
    :pending-label="t('正在部署', 'Deploying')" :success-label="t('部署完成', 'Deployed')" :reset-after="2400" />
</template>
