<script setup lang="ts">
import { t } from '../locale'
import { GlassAccordion, GlassSurfaceProvider } from '../../components'
import { computed, ref } from 'vue'

const pills = ref<string[]>([])
const tiles = ref<string[]>([])
const items = computed(() => [
  { value: 'delivery', title: t('配送需要多久？', 'How long does shipping take?'), content: t('标准配送通常需要三到五个工作日。', 'Standard shipping usually takes three to five business days.') },
  { value: 'return', title: t('可以退换货吗？', 'Can I return or exchange an item?'), content: t('收货后可从订单详情提交退换申请。', 'Request a return or exchange from your order details after delivery.') },
  { value: 'support', title: t('如何联系支持？', 'How do I contact support?'), content: t('通过订单中的帮助入口联系支持团队。', 'Use the help link in your order to contact support.') },
])
</script>

<template>
  <GlassSurfaceProvider surface="hybrid">
    <div class="grid w-full max-w-[50rem] grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] justify-items-center gap-5 [&:lang(zh)]:max-w-xl">
      <div class="grid w-full min-w-0 max-w-lg content-start gap-2">
        <strong>{{ t('胶囊', 'Pills') }}</strong>
        <GlassAccordion v-model="pills" :items="items"
          :labels="{ previous: t('上一项', 'Previous item'), next: t('下一项', 'Next item'), close: t('关闭回答', 'Close answer') }" />
      </div>
      <div class="grid w-full min-w-0 max-w-lg content-start gap-2">
        <strong>{{ t('卡片', 'Tiles') }}</strong>
        <GlassAccordion v-model="tiles" :items="items" variant="tiles" multiple />
      </div>
    </div>
  </GlassSurfaceProvider>
</template>
