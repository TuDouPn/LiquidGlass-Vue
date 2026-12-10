<script setup lang="ts">
import { ref } from 'vue'
import { GlassButton, GlassPopover } from '../../components'

const open = ref(false)
const color = ref('蓝色')
</script>

<template>
  <div class="grid justify-items-center gap-3">
    <GlassPopover v-model="open" label="选择标记颜色" trigger="标记颜色"
      over="edge" from="top" side="top">
      <div class="flex flex-wrap gap-2 p-2">
        <GlassButton v-for="item in ['蓝色', '绿色', '紫色']" :key="item" size="sm"
          @click="color = item; open = false">{{ item }}</GlassButton>
      </div>
    </GlassPopover>
    <p role="status">当前颜色 {{ color }}</p>
  </div>
</template>
