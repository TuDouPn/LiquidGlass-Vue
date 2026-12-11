<script setup lang="ts">
import { computed } from 'vue'
import { ArrowRight } from 'lucide-vue-next'
import { locale, t } from './locale'

const updates = [
  {
    date: '2026-12-11',
    title: ['v0.2.0 新增玻璃轮播', 'v0.2.0 Glass carousel'],
    description: [
      '新增 GlassCarousel，用于横向或纵向浏览一组图片或卡片。两端可以淡出和折射，并支持循环与自动播放。',
      'Added GlassCarousel for browsing images or cards horizontally or vertically. Edges can fade and refract, and slides can loop or play automatically.',
    ],
    link: { path: '/components/carousel', label: ['查看轮播', 'View the carousel'] },
  },
  {
    date: '2026-12-11',
    title: ['玻璃渲染和组件总览更新', 'Glass rendering and component catalog'],
    description: [
      '减少静止玻璃的重复背景采样，修复单边框的折射、滚动时的反光、叠放阴影和扫幕高光。组件总览采用白底等高布局，搜索结果展开时浮在相邻卡片上方。',
      'Glass reuses more background samples when idle. This update also fixes refraction on single-sided borders, reflections during scrolling, overlapping shadows, and sweep highlights. The catalog uses white, equal-height cards with search results layered above neighboring demos.',
    ],
    link: { path: '/components', label: ['浏览组件', 'Browse components'] },
  },
  {
    date: '2026-12-11',
    title: ['新增 AI 接入指南', 'Coding agent guide'],
    description: [
      '新增 llms.txt、SKILL.md 和中英文组件文档。复制提示词给 Coding Agent，即可让它查阅组件 API 和 Vue 示例。',
      'The guide includes llms.txt, SKILL.md, and bilingual component documentation. Copy the prompt to give your coding agent a starting point for APIs and Vue examples.',
    ],
    link: { path: '/guide/ai', label: ['查看 AI 接入', 'View the AI guide'] },
  },
  {
    date: '2026-12-10',
    title: ['官网上线', 'Website launch'],
    description: [
      '上线 20 个组件和扫幕转场的交互预览与中英文文档。顶部导航支持语言切换和 GitHub Star 展示，浏览器标签页使用液态玻璃图标。',
      'The website launched with interactive previews and bilingual docs for 20 components and the sweep transition, a language picker and GitHub star count in the header, and a liquid glass favicon.',
    ],
  },
] as const

const dateFormat = computed(() => new Intl.DateTimeFormat(locale.value, {
  dateStyle: 'medium',
  timeZone: 'UTC',
}))
</script>

<template>
  <article class="guide">
    <header class="page-head">
      <div class="breadcrumb">{{ t('开始使用', 'Getting started') }}</div>
      <h1>{{ t('更新日志', 'Changelog') }}</h1>
    </header>

    <ol class="timeline">
      <li v-for="update in updates" :key="update.date + update.title[0]" class="timeline-entry">
        <time :datetime="update.date">{{ dateFormat.format(new Date(update.date)) }}</time>
        <span class="timeline-line" aria-hidden="true"></span>
        <div class="timeline-detail">
          <h2>{{ t(update.title[0], update.title[1]) }}</h2>
          <p>{{ t(update.description[0], update.description[1]) }}</p>
          <RouterLink v-if="'link' in update" class="text-link" :to="update.link.path">
            {{ t(update.link.label[0], update.link.label[1]) }}
            <ArrowRight :size="16" aria-hidden="true" />
          </RouterLink>
        </div>
      </li>
    </ol>
  </article>
</template>

<style scoped>
.timeline {
  margin: 32px 0 0;
  padding: 0;
  list-style: none;
}

.timeline-entry {
  display: grid;
  grid-template-columns: 136px 1px minmax(0, 1fr);
  column-gap: 22px;
}

.timeline-entry time {
  padding-top: 4px;
  color: var(--quiet);
  font-family: var(--mono);
  font-size: 13px;
}

.timeline-line {
  position: relative;
}

.timeline-line::after {
  content: '';
  position: absolute;
  inset: 11px 0 -11px;
  background: var(--line);
}

.timeline-line::before {
  content: '';
  position: absolute;
  top: 7px;
  left: -4px;
  z-index: 1;
  width: 9px;
  height: 9px;
  border: 2px solid var(--line-strong);
  border-radius: 50%;
  background: var(--page);
}

.timeline-entry:first-child .timeline-line::before {
  border-color: var(--focus);
  background: var(--focus);
}

.timeline-entry:last-child .timeline-line::after { display: none; }

.timeline-detail { padding-bottom: 32px; }
.timeline-entry:last-child .timeline-detail { padding-bottom: 0; }
.timeline-detail h2 { font-size: 23px; line-height: 1.3; }
.timeline-detail p { margin-top: 8px; color: var(--quiet); font-size: 15px; line-height: 1.7; }
.timeline-detail a { min-height: 44px; }

@media (max-width: 530px) {
  .timeline { margin-top: 27px; padding-inline-start: 4px; }
  .timeline-entry { grid-template-columns: 1px minmax(0, 1fr); column-gap: 17px; }
  .timeline-line { grid-column: 1; grid-row: 1 / span 2; }
  .timeline-entry time { grid-column: 2; grid-row: 1; margin-bottom: 7px; }
  .timeline-detail { grid-column: 2; grid-row: 2; }
}
</style>
