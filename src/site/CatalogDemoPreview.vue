<script setup lang="ts">
import { Bookmark, Compass, House, UserRound, ArrowRight, ArrowUpRight, AudioLines, ChevronDown, ChevronLeft, ChevronRight, Ellipsis, Mail, Package, Play, Search, Sparkles } from 'lucide-vue-next'
import { t } from './locale'
import type { ComponentSlug } from './catalog'
import { GlassThinkingOrbs } from '../components'

defineProps<{ slug: ComponentSlug }>()

const triggerLabels: Partial<Record<ComponentSlug, [string, string]>> = {
  select: ['夜色', 'Night'],
  'dropdown-menu': ['更多操作', 'More actions'],
  popover: ['查看材质', 'View material'],
  dialog: ['打开对话框', 'Open dialog'],
  sheet: ['打开抽屉', 'Open sheet'],
  toast: ['显示提示', 'Show toast'],
  sweep: ['切换场景', 'Switch scene'],
}

function triggerLabel(slug: ComponentSlug) {
  const words = triggerLabels[slug]
  return words && t(...words)
}
</script>

<template>
  <div v-if="slug === 'thinking-orbs'" class="catalog-demo-preview" aria-hidden="true">
    <GlassThinkingOrbs paused :size="44" :label="t('正在思考…', 'Thinking…')" />
  </div>
  <div v-else-if="slug === 'carousel'" class="catalog-demo-preview carousel-preview" aria-hidden="true">
    <div class="carousel-preview-frame">
      <div class="carousel-preview-slides">
        <span /><strong>{{ t('极光紫', 'Aurora violet') }}</strong><span />
      </div>
      <span class="preview-pill carousel-preview-arrow"><ChevronLeft :size="20" /></span>
      <span class="preview-pill carousel-preview-arrow"><ChevronRight :size="20" /></span>
    </div>
    <div class="carousel-preview-controls">
      <span class="preview-pill"><Play :size="17" /></span>
      <span class="preview-pill carousel-preview-dots"><i v-for="dot in 4" :key="dot" /></span>
    </div>
  </div>
  <div v-else-if="slug === 'button'" class="catalog-demo-preview" aria-hidden="true">
    <span class="preview-pill px-5"><Sparkles :size="16" />{{ t('点亮灵感', 'Spark an idea') }}<ArrowUpRight :size="16" /></span>
  </div>
  <div v-else-if="slug === 'action-button'" class="catalog-demo-preview flex gap-2" aria-hidden="true">
    <span class="preview-pill px-5">{{ t('提交更改', 'Submit changes') }}</span>
    <span class="preview-pill"><ArrowRight :size="16" /></span>
  </div>
  <div v-else-if="slug === 'tab-bar'" class="catalog-demo-preview catalog-tab-preview w-full max-w-sm justify-around items-center h-16" aria-hidden="true">
    <House :size="22" /><Compass :size="22" /><Bookmark :size="22" /><UserRound :size="22" />
  </div>
  <div v-else-if="slug === 'tabs'" class="catalog-demo-preview demo-stack" aria-hidden="true">
    <div class="catalog-tab-preview">
      <span>{{ t('日', 'Day') }}</span><span>{{ t('周', 'Week') }}</span><span>{{ t('月', 'Month') }}</span>
    </div>
    <span class="demo-state">{{ t('当前视图 · 周', 'Current view · Week') }}</span>
  </div>
  <div v-else-if="slug === 'badge'" class="catalog-demo-preview w-full max-w-72 px-2 pt-3" aria-hidden="true">
    <div class="preview-surface relative rounded-2xl px-4 pb-3.5 pt-5">
      <span class="absolute -top-2.5 -right-1.5 rounded-full bg-[#1d6dcd] px-2.5 py-1 text-xs font-semibold text-white">{{ t('新功能', 'New feature') }}</span>
      <strong class="text-base">{{ t('十二月更新', 'December update') }}</strong>
      <p class="mt-2 text-sm leading-relaxed">{{ t('滑杆、开关和复选框已加入组件库。', 'Sliders, switches, and checkboxes have joined the library.') }}</p>
    </div>
  </div>
  <div v-else-if="slug === 'slide-to-confirm'" class="catalog-demo-preview preview-track w-full max-w-xs" aria-hidden="true">
    <span class="preview-pill"><ArrowRight :size="17" /></span>
    <strong>{{ t('滑动解锁', 'Slide to unlock') }}</strong>
  </div>
  <div v-else-if="slug === 'swipe-list'" class="catalog-demo-preview preview-notifications" aria-hidden="true">
    <div class="preview-surface">
      <Package :size="17" />
      <div><strong>{{ t('包裹已送达', 'Package delivered') }}</strong><p>{{ t('可前往楼下自提柜取件。', 'Pick it up at the parcel locker.') }}</p></div>
      <Ellipsis :size="17" />
    </div>
    <div class="preview-surface">
      <Mail :size="17" />
      <div><strong>{{ t('新的活动邀请', 'New invitation') }}</strong><p>{{ t('周六上午一起去看展。', 'Join us at the gallery on Saturday.') }}</p></div>
      <Ellipsis :size="17" />
    </div>
  </div>
  <div v-else-if="slug === 'card'" class="catalog-demo-preview preview-surface preview-weather" aria-hidden="true">
    <strong>{{ t('洛阳', 'Luoyang') }}</strong>
    <p>{{ t('正在更新天气…', 'Loading weather…') }}</p>
    <span class="underline">Open-Meteo</span>
  </div>
  <div v-else-if="slug === 'slider'" class="catalog-demo-preview preview-slider" aria-hidden="true">
    <div><span>{{ t('折射强度', 'Refraction') }}</span><span>68</span></div>
    <span class="preview-slider-track" />
  </div>
  <div v-else-if="slug === 'switch'" class="catalog-demo-preview demo-switch text-sm" aria-hidden="true">
    <AudioLines :size="20" class="switch-lit" />
    <span class="preview-switch" />{{ t('环境光', 'Ambient light') }}
  </div>
  <div v-else-if="slug === 'radio'" class="catalog-demo-preview preview-radio" aria-hidden="true">
    <span class="preview-surface" />{{ t('关闭', 'Off') }}<span class="preview-surface" />{{ t('列表', 'All') }}
  </div>
  <div v-else-if="slug === 'checkbox'" class="catalog-demo-preview preview-checkbox" aria-hidden="true">
    <span class="preview-surface" />{{ t('记住此设备', 'Remember this device') }}
  </div>
  <div v-else-if="slug === 'button-group'" class="catalog-demo-preview preview-pill gap-3 px-4" aria-hidden="true">
    <span>{{ t('撤销', 'Undo') }}</span><span>{{ t('重做', 'Redo') }}</span><span>{{ t('复制', 'Copy') }}</span>
  </div>
  <div v-else-if="slug === 'menu'" class="catalog-demo-preview preview-pill w-12" aria-hidden="true">
    <Ellipsis :size="19" />
  </div>
  <div v-else-if="slug === 'input' || slug === 'search'" class="catalog-demo-preview preview-field" aria-hidden="true">
    <span v-if="slug === 'input'">{{ t('电子邮箱', 'Email') }}</span>
    <div class="preview-pill px-4">
      <Search v-if="slug === 'search'" :size="17" />
      {{ slug === 'search' ? t('试试输入「玻璃」', 'Try “glass”') : 'name@example.com' }}
    </div>
  </div>
  <div v-else-if="slug === 'accordion'" class="catalog-demo-preview preview-accordion" aria-hidden="true">
    <div class="preview-pill">{{ t('动态折射', 'Dynamic refraction') }}<ChevronDown :size="17" /></div>
    <div class="preview-pill">{{ t('自定义样式', 'Custom styles') }}<ChevronDown :size="17" /></div>
  </div>
  <div v-else-if="slug === 'date-reel'" class="catalog-demo-preview preview-date" aria-hidden="true">
    <span class="preview-pill">2026</span><span class="preview-pill">12</span><span class="preview-pill">10</span>
  </div>
  <div v-else class="catalog-demo-preview demo-stack" aria-hidden="true">
    <span class="preview-pill px-5">
      {{ triggerLabel(slug) }}
      <ChevronDown v-if="slug === 'select' || slug === 'dropdown-menu'" :size="16" />
    </span>
    <span v-if="slug === 'sweep'" class="demo-state">{{ t('场景一 · 夜色', 'Scene 1 · Night') }}</span>
  </div>
</template>

<style scoped>
.preview-pill, .preview-surface {
  background: color-mix(in srgb, var(--catalog-panel) 72%, transparent);
  border: 1px solid var(--line-strong);
  box-shadow: 0 2px 6px rgb(0 0 0 / 8%);
}
.preview-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 40px;
  height: 40px;
  gap: 8px;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
}
.demo-stack .catalog-tab-preview > span:first-child { background: transparent; color: var(--quiet); }
.demo-stack .catalog-tab-preview > span:nth-child(2) { background: var(--catalog-panel); color: var(--ink); }
.preview-track {
  display: grid;
  grid-template-columns: 40px 1fr 40px;
  align-items: center;
  height: 48px;
  padding: 4px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--catalog-stage);
  text-align: center;
  font-size: 14px;
}
.preview-notifications { display: grid; gap: 12px; width: min(100%, 580px); }
.preview-notifications .preview-surface {
  display: grid;
  grid-template-columns: 17px minmax(0, 1fr) 17px;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border-radius: 22px;
  font-size: 14px;
}
.preview-notifications p { color: var(--quiet); font-size: 12px; }
.preview-weather { border-radius: 22px; padding: 12px 16px; font-size: 13px; }
.preview-weather p { margin-block: 4px; }
.preview-slider { width: min(320px, calc(100% - 32px)); font-size: 13px; }
.preview-slider > div { display: flex; justify-content: space-between; margin-bottom: 16px; }
.preview-slider-track {
  display: block;
  position: relative;
  height: 10px;
  border-radius: 999px;
  background: linear-gradient(to right, var(--focus) 68%, var(--line-strong) 68%);
}
.preview-slider-track::after {
  content: '';
  position: absolute;
  left: 68%;
  top: 50%;
  translate: -50% -50%;
  width: 44px;
  height: 22px;
  border-radius: 999px;
  background: var(--catalog-panel);
}
.preview-switch { width: 48px; height: 26px; padding: 3px; border-radius: 999px; background: var(--focus); }
.preview-switch::after {
  content: '';
  display: block;
  width: 20px;
  height: 20px;
  margin-inline-start: auto;
  border-radius: 50%;
  background: white;
}
.preview-radio > span { width: 24px; height: 24px; border-radius: 50%; }
.preview-radio > span:last-child { margin-left: 15px; background: radial-gradient(circle, white 28%, #328aff 32%, #1666b7); }
.preview-radio, .preview-checkbox { display: flex; align-items: center; gap: 9px; font-size: 14px; }
.preview-checkbox > span { width: 24px; height: 24px; border-radius: 8px; }
.preview-field { display: grid; gap: 5px; width: min(100%, 260px); font-size: 13px; }
.preview-field .preview-pill { justify-content: flex-start; color: var(--quiet); font-weight: 400; }
.preview-accordion { display: grid; gap: 10px; width: min(100%, 272px); }
.preview-accordion .preview-pill { justify-content: space-between; padding-inline: 12px; }
.preview-date { display: flex; gap: 8px; }
.preview-date .preview-pill { min-width: 44px; padding-inline: 8px; border-radius: 14px; }
.carousel-preview { width: min(100%, 590px); }
.carousel-preview-frame { position: relative; }
.carousel-preview-slides {
  display: flex;
  justify-content: center;
  align-items: center;
  overflow: hidden;
  gap: 12px;
}
.carousel-preview-slides > * {
  flex: 0 0 72%;
  height: var(--carousel-slide-height);
  border-radius: 22px;
}
.carousel-preview-slides > span { height: calc(var(--carousel-slide-height) * .94); }
.carousel-preview-slides > span:first-child { background: linear-gradient(to right, transparent 84%, #092f52); }
.carousel-preview-slides > strong {
  background:
    linear-gradient(0deg, rgb(0 0 0 / 58%), transparent 48%),
    radial-gradient(ellipse at 76% 9%, #cda8ff, transparent 62%),
    #231348;
  display: grid;
  align-items: end;
  padding: clamp(16px, 3vw, 28px);
  color: white;
  font-size: clamp(21px, 4vw, 38px);
  line-height: 1.1;
  font-weight: 650;
}
.carousel-preview-slides > span:last-child { background: linear-gradient(to left, transparent 84%, #522333); }
.carousel-preview .preview-pill { min-width: 44px; height: 44px; }
.carousel-preview-arrow { position: absolute; top: 50%; translate: 0 -50%; }
.carousel-preview-arrow:last-child { inset-inline-end: 0; }
.carousel-preview-controls { display: flex; justify-content: center; gap: 8px; padding-top: 14px; }
.carousel-preview-dots { gap: 0; padding-inline: 7px; }
.carousel-preview-dots i { display: grid; place-items: center; width: 30px; }
.carousel-preview-dots i::after { content: ''; width: 7px; height: 7px; border-radius: 50%; background: currentColor; opacity: .43; }
.carousel-preview-dots i:nth-child(2)::after { opacity: 1; }
</style>
