<script setup lang="ts">
import { GlassActionButton } from '../../components'
import { ref } from 'vue'
const paid = ref(false)
const pay = () => new Promise<void>(resolve => setTimeout(resolve, 400))
</script>

<template>
  <div class="grid justify-items-center gap-3">
    <strong class="text-2xl" aria-live="polite">{{ paid ? '订单已确认' : '¥48.00' }}</strong>
    <p>周五 20:00 · 两张票</p>
    <GlassActionButton label="模拟付款" success-label="支付完成" :action="pay"
      :sweep="{ from: 'center', change: () => { paid = true } }" />
  </div>
</template>
