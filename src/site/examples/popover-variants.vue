<script setup lang="ts">
import { t } from '../locale'
import { ref } from 'vue'
import { GlassButton, GlassPopover } from '../../components'

const open = ref(false)
const color = ref(t('蓝色', 'Blue'))
</script>

<template>
  <div class="grid justify-items-center gap-3">
    <GlassPopover surface="hybrid" v-model="open" :label="t('选择标记颜色', 'Choose a marker color')" :trigger="t('标记颜色', 'Marker color')"
      over="edge" from="top" side="top">
      <div class="flex flex-wrap gap-2 p-2">
        <GlassButton surface="hybrid" v-for="item in [t('蓝色', 'Blue'), t('绿色', 'Green'), t('紫色', 'Purple')]" :key="item" size="sm"
          @click="color = item; open = false">{{ item }}</GlassButton>
      </div>
    </GlassPopover>
    <p role="status">{{ t('当前颜色', 'Current color') }} {{ color }}</p>
  </div>
</template>
