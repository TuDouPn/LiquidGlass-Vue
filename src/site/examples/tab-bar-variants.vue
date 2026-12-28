<script setup lang="ts">
import { computed, ref } from 'vue'
import { Bookmark, Compass, House, UserRound } from 'lucide-vue-next'
import { GlassSlider, GlassTabBar, GlassTabBarPanel, type GlassSurface } from '../../components'
import { t } from '../locale'

withDefaults(defineProps<{ hideControls?: boolean; surface?: GlassSurface }>(), { surface: 'hybrid' })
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
  <GlassTabBar default-value="home" :surface="surface" inline :items="items" :label="t('主导航', 'Main navigation')"
    :tint="barTint" :blur="7 * barTint" style="--bar-active: light-dark(#0270f5, #8bc6ff)">
    <template v-if="!hideControls" #default>
      <GlassTabBarPanel v-for="item in items" :key="item.value" :value="item.value"
        :keep-mounted="item.value !== 'profile'" class="draft">
        <label>
          <strong>{{ item.label }}</strong>
          <input type="text" :placeholder="t('输入草稿，再切换标签', 'Write a draft, then switch tabs')" />
        </label>
        <small>{{ item.value === 'profile'
          ? t('离开后清空这份草稿。', 'This draft clears when you leave.')
          : t('切换到其他标签再回来，草稿仍会保留。', 'Switch tabs and come back to find your draft here.') }}</small>
      </GlassTabBarPanel>
    </template>
    <template #icon="{ index }">
      <component :is="icons[index]" :size="22" :stroke-width="2.2" />
    </template>
  </GlassTabBar>
  <GlassSlider v-if="!hideControls && surface === 'liquid'" v-model="barTransparency" :label="t('导航栏透明度', 'Bar transparency')"
    size="sm" color="#0270f5" :show-value="false" style="max-width: 410px; margin-top: 22px">
    <template #end-icon><span aria-hidden="true" style="width: 5ch; text-align: right; font-size: 13px; font-variant-numeric: tabular-nums">{{ barTransparency }}%</span></template>
  </GlassSlider>
</template>

<style scoped>
.draft { box-sizing: border-box; width: min(100%, 410px); margin-bottom: 16px; padding: 18px; border-radius: 22px; background: light-dark(#ffffffde, #20222aeb); color: light-dark(#151824, #f4f5fa); }
.draft input { display: block; box-sizing: border-box; width: 100%; margin: 10px 0; padding: 10px 12px; border: 1px solid #80808060; border-radius: 12px; background: light-dark(#fff, #13151b); color: inherit; font-size: 16px; }
.draft small { display: block; line-height: 1.5; }
</style>
