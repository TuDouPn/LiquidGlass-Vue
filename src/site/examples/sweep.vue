<script setup lang="ts">
import { t } from '../locale'
import { GlassActionButton } from '../../components'
import { ref } from 'vue'
const paid = ref(false)
const pay = () => new Promise<void>(resolve => setTimeout(resolve, 400))
</script>

<template>
  <div class="grid justify-items-center gap-3">
    <strong class="text-2xl" aria-live="polite">{{ paid ? t('订单已确认', 'Order confirmed') : '¥48.00' }}</strong>
    <p>{{ t('周五 20:00 · 两张票', 'Friday 20:00 · Two tickets') }}</p>
    <GlassActionButton surface="hybrid" :label="t('模拟付款', 'Simulate payment')" :success-label="t('支付完成', 'Payment complete')" :action="pay"
      :sweep="{ from: 'center', change: () => { paid = true } }" />
  </div>
</template>
