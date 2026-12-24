<script setup lang="ts">
import { computed, ref } from 'vue'
import { Bookmark, Compass, House, UserRound } from 'lucide-vue-next'
import { GlassSlider, GlassTabBar, type GlassSurface } from '../../components'
import { t } from '../locale'

withDefaults(defineProps<{ hideControls?: boolean; surface?: GlassSurface }>(), { surface: 'hybrid' })
const page = ref('home')
const barTransparency = ref(50)
const barTint = computed(() => (100 - barTransparency.value) / 100)
const items = [
  { value: 'home', label: t('首页', 'Home') },
  { value: 'explore', label: t('发现', 'Explore') },
  { value: 'saved', label: t('收藏', 'Saved') },
  { value: 'profile', label: t('我的', 'Profile') },
]
const icons = [House, Compass, Bookmark, UserRound]
</script>

<template>
  <GlassTabBar v-model="page" :surface="surface" inline :items="items" :label="t('主导航', 'Main navigation')"
    :tint="barTint" :blur="7 * barTint" style="--bar-active: light-dark(#0270f5, #8bc6ff)">
    <template #icon="{ index }">
      <component :is="icons[index]" :size="22" :stroke-width="2.2" />
    </template>
  </GlassTabBar>
  <GlassSlider v-if="!hideControls && surface === 'liquid'" v-model="barTransparency" :label="t('导航栏透明度', 'Bar transparency')"
    size="sm" color="#0270f5" :show-value="false" style="max-width: 410px; margin-top: 22px">
    <template #end-icon><span aria-hidden="true" style="width: 5ch; text-align: right; font-size: 13px; font-variant-numeric: tabular-nums">{{ barTransparency }}%</span></template>
  </GlassSlider>
</template>
