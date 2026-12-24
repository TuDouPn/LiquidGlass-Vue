<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { Clock3, Heart, Library, X } from 'lucide-vue-next'
import { GlassSlider, GlassTabBar, GlassTabs, type GlassSurface, type GlassTabBarMode } from '../../components'
import { t } from '../locale'

withDefaults(defineProps<{ surface?: GlassSurface }>(), { surface: 'hybrid' })
const items = [
  { value: 'library', label: t('资料库', 'Library') },
  { value: 'recent', label: t('最近', 'Recent') },
  { value: 'saved', label: t('喜欢', 'Liked') },
]
const icons = [Library, Clock3, Heart]
const tracks = [
  ['Blue Hour', 'Soft Current', '3:42', '#2e64dc', '#a1fafe'],
  ['Clementine', 'Ari Bloom', '2:58', '#fd6030', '#ffe284'],
  ['Afterglow', 'Luma Park', '4:06', '#6a36bb', '#ffb8cc'],
  ['Palm Springs', 'June West', '3:21', '#0d736a', '#c5ef91'],
  ['New Light', 'Studio 93', '2:46', '#c53660', '#ffca90'],
  ['Satellite', 'Luma Park', '3:54', '#243482', '#9c96ff'],
  ['Silver Lining', 'Soft Current', '4:12', '#297098', '#daeff2'],
  ['Sunday', 'June West', '3:09', '#ed8922', '#ffe9af'],
]
const selected = ref('library')
const modes = [
  { value: 'both', label: t('图文', 'Both') },
  { value: 'icon', label: t('仅图标', 'Icons') },
  { value: 'text', label: t('仅文字', 'Text') },
]
const expanded = ref<GlassTabBarMode>('both')
const collapsed = ref<GlassTabBarMode>('icon')
const barTransparency = ref(50)
const barTint = computed(() => (100 - barTransparency.value) / 100)
const saved = ref(new Set(['Blue Hour', 'Afterglow', 'Sunday']))
const list = ref<HTMLElement>()
const search = ref<HTMLInputElement>()
const searching = ref(false)
const query = ref('')
const visible = computed(() => {
  const songs = selected.value === 'recent' ? tracks.slice(-5).reverse()
    : selected.value === 'saved' ? tracks.filter(([title]) => saved.value.has(title)) : tracks
  return songs.filter(([title, artist]) => (title + ' ' + artist).toLowerCase().includes(query.value.trim().toLowerCase()))
})
watch([selected, query], () => list.value?.scrollTo(0, 0))
async function toggleSearch() {
  searching.value = !searching.value
  query.value = ''
  await nextTick()
  if (searching.value) search.value?.focus()
}
</script>

<template>
  <section class="music">
    <input v-if="searching" ref="search" v-model="query" type="search"
      :placeholder="t('搜索歌曲或艺人', 'Search songs or artists')" :aria-label="t('搜索歌曲或艺人', 'Search songs or artists')"
      @keydown.esc.prevent="toggleSearch" />
    <h3 v-else>{{ items.find(item => item.value === selected)?.label }}</h3>
    <div ref="list" class="songs" tabindex="0" :aria-label="t('歌曲列表', 'Songs')">
      <div v-for="[title, artist, duration, ink, paper] in visible" :key="title" class="song">
        <span class="cover" :style="{ '--ink-color': ink, '--paper': paper }" aria-hidden="true" />
        <div><strong>{{ title }}</strong><small>{{ artist }}</small></div>
        <small>{{ duration }}</small>
        <button type="button" :aria-pressed="saved.has(title)" :aria-label="t('喜欢', 'Like') + ' ' + title"
          @click="saved.has(title) ? saved.delete(title) : saved.add(title)">
          <Heart :size="17" :fill="saved.has(title) ? 'currentColor' : 'none'" />
        </button>
      </div>
      <p v-if="!visible.length">{{ t('没有歌曲', 'No songs') }}</p>
    </div>
    <div class="dock">
      <div class="song-fade" aria-hidden="true"></div>
      <GlassTabBar v-model="selected" :surface="surface" inline :items="items" :scroll-target="list" :label="t('音乐', 'Music')"
        :mode="{ expanded, collapsed }"
        :tint="barTint" :blur="7 * barTint" style="--bar-active: light-dark(#0270f5, #8bc6ff)"
        :search-label="searching ? t('关闭搜索', 'Close search') : t('搜索', 'Search')" :search-active="searching"
        @search="toggleSearch">
        <template #icon="{ index }">
          <component :is="icons[index]" :size="22" :stroke-width="2.2" />
        </template>
        <template v-if="searching" #search><X :size="23" /></template>
      </GlassTabBar>
    </div>
  </section>
  <div class="mode-controls">
    <div>
      <span>{{ t('展开时', 'Expanded') }}</span>
      <GlassTabs surface="hybrid" v-model="expanded" :options="modes" :label="t('展开时', 'Expanded')" size="sm" />
    </div>
    <div>
      <span>{{ t('收起时', 'Collapsed') }}</span>
      <GlassTabs surface="hybrid" v-model="collapsed" :options="modes" :label="t('收起时', 'Collapsed')" size="sm" />
    </div>
  </div>
  <GlassSlider v-if="surface === 'liquid'" v-model="barTransparency" :label="t('导航栏透明度', 'Bar transparency')"
    size="sm" color="#0270f5" :show-value="false" style="max-width: 432px; margin-top: 14px">
    <template #end-icon><span class="percentage" aria-hidden="true">{{ barTransparency }}%</span></template>
  </GlassSlider>
</template>

<style scoped>
.mode-controls { width: min(100%, 432px); display: grid; gap: 10px; margin-top: 22px; }
.mode-controls > div { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; }
.mode-controls span { padding-inline: 4px; font-size: 13px; font-weight: 500; }
.percentage { width: 5ch; text-align: right; font-size: 13px; font-variant-numeric: tabular-nums; }
.music { position: relative; width: min(100%, 432px); color: light-dark(#151824, #f4f5fa); background: light-dark(rgb(255 255 255 / 74%), rgb(26 26 32 / 74%)); border-radius: 26px; overflow: hidden; box-shadow: 0 14px 42px #141d3514; }
.music h3, .music input { display: block; box-sizing: border-box; height: 40px; width: calc(100% - 40px); margin: 14px 20px 6px; }
.music h3 { display: flex; align-items: center; font-size: 24px; font-weight: 720; letter-spacing: -.03em; }
.music input { padding: 0 14px; border: none; border-radius: 14px; background: light-dark(#eef0f5, #34343c); color: inherit; font-size: 16px; }
.songs { height: 320px; overflow: auto; overscroll-behavior: contain; scrollbar-width: none; scroll-padding-bottom: 92px; }
.songs p { padding: 12px 20px; }
.song { display: flex; align-items: center; gap: 12px; height: 66px; padding: 0 10px 0 20px; }
.song:last-child { margin-bottom: 92px; }
.song div { flex: 1; min-width: 0; }
.song strong, .song small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.song strong { font-size: 15px; font-weight: 620; }
.song small { margin-top: 3px; font-size: 12px; font-variant-numeric: tabular-nums; opacity: .66; }
.song button { display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: none; background: none; color: inherit; cursor: pointer; }
.song button[aria-pressed="true"] { color: #ef395c; }
.cover { width: 48px; height: 48px; flex: none; border-radius: 9px; background: radial-gradient(circle at 64% 32%, var(--paper) 0 15%, transparent 16%), linear-gradient(155deg, transparent 53%, var(--ink-color) 54% 61%, transparent 62%), linear-gradient(30deg, var(--ink-color) 30%, var(--paper) 52%, var(--ink-color) 85%); }
.song:nth-child(even) .cover { background: repeating-radial-gradient(circle at 0% 100%, var(--ink-color) 0 7px, var(--paper) 8px 11px); }
.song:nth-child(3n) .cover { background: radial-gradient(ellipse at 70% 75%, var(--paper), transparent 56%), linear-gradient(50deg, var(--ink-color) 36%, var(--paper) 37%, var(--ink-color) 70%); }
.dock { position: absolute; inset: auto 12px 12px; }
.song-fade {
  position: absolute;
  inset: -16px -12px -12px;
  pointer-events: none;
  background: light-dark(rgb(255 255 255 / 32%), rgb(26 26 32 / 36%));
  -webkit-backdrop-filter: blur(5px);
  backdrop-filter: blur(5px);
  mask-image: linear-gradient(transparent, black 24px);
}
</style>
