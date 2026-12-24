<script setup lang="ts">
import { t } from '../locale'
import { GlassAccordion, GlassSurfaceProvider, type GlassSurface } from '../../components'
import { ref } from 'vue'

withDefaults(defineProps<{ surface?: GlassSurface }>(), { surface: 'hybrid' })

const opened = ref<string[]>([])
const items = [
  { value: 'delivery', title: t('配送需要多久？', 'How long does shipping take?'), content: t('标准配送通常需要三到五个工作日。', 'Standard shipping usually takes three to five business days.') },
  { value: 'return', title: t('可以退换货吗？', 'Can I return or exchange an item?'), content: t('收货后可从订单详情提交退换申请。', 'Request a return or exchange from your order details after delivery.') },
]
</script>

<template>
  <div class="w-full max-w-sm [&:lang(zh)]:max-w-xs">
    <GlassSurfaceProvider :surface="surface">
      <GlassAccordion v-model="opened" :items="items" />
    </GlassSurfaceProvider>
  </div>
</template>
