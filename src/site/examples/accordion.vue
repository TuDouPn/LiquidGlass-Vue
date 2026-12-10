<script setup lang="ts">
import { GlassAccordion } from '../../components'
import { ref } from 'vue'
const opened = ref<string[]>([])
const items = [
  { value: 'delivery', title: '配送需要多久？', content: '标准配送通常需要三到五个工作日。' },
  { value: 'return', title: '可以退换货吗？', content: '收货后可从订单详情提交退换申请。' },
]
</script>

<template>
  <div class="w-full max-w-xs"><GlassAccordion v-model="opened" :items="items" /></div>
</template>
