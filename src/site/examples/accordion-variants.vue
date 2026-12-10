<script setup lang="ts">
import { GlassAccordion } from '../../components'
import { ref } from 'vue'

const pills = ref<string[]>([])
const tiles = ref<string[]>([])
const items = [
  { value: 'delivery', title: '配送需要多久？', content: '标准配送通常需要三到五个工作日。' },
  { value: 'return', title: '可以退换货吗？', content: '收货后可从订单详情提交退换申请。' },
  { value: 'support', title: '如何联系支持？', content: '通过订单中的帮助入口联系支持团队。' },
]
</script>

<template>
  <div class="grid w-full max-w-xl gap-5 sm:grid-cols-2">
    <div class="grid content-start gap-2">
      <strong>胶囊</strong>
      <GlassAccordion v-model="pills" :items="items" />
    </div>
    <div class="grid content-start gap-2">
      <strong>卡片</strong>
      <GlassAccordion v-model="tiles" :items="items" variant="tiles" multiple />
    </div>
  </div>
</template>
