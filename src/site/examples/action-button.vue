<script setup lang="ts">
import { t } from '../locale'
import { GlassActionButton } from '../../components'
const deploy = () => new Promise<void>(resolve => setTimeout(resolve, 750))
</script>

<template>
  <GlassActionButton :label="t('部署到生产环境', 'Deploy to production')" :action="deploy"
    :pending-label="t('正在部署', 'Deploying')" :success-label="t('部署完成', 'Deployed')" :reset-after="2400" />
</template>
