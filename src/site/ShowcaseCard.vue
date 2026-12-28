<script lang="ts">
const firstPreviews = new Set(['button', 'action-button', 'tab-bar', 'tabs', 'badge', 'thinking-orbs', 'slide-to-confirm', 'swipe-list', 'carousel'])
const asyncPreviews = new Set(['tab-bar', 'carousel', 'swipe-list', 'card'])
</script>

<script setup lang="ts">
import { ArrowUpRight } from 'lucide-vue-next'
import type { catalog } from './catalog'
import CatalogDemoPreview from './CatalogDemoPreview.vue'
import ComponentDemo from './ComponentDemo.vue'
import { locale, t, sitePath } from './locale'

defineProps<{ entry: (typeof catalog)[number]; featured?: boolean; showDemo: boolean; showAllPreviews?: boolean }>()
</script>

<template>
  <article class="showcase-card" :class="{ 'showcase-featured': featured }" data-glass-snapshot-root>
    <div class="showcase-caption">
      <code v-if="featured" class="showcase-identifier">{{ entry.component }}</code>
      <h2>
        <RouterLink class="showcase-link" :to="sitePath('/components/' + entry.slug)">
          <span>{{ t(entry.name, entry.englishName) }}</span>
          <span class="showcase-arrow"><ArrowUpRight :size="17" aria-hidden="true" /></span>
        </RouterLink>
      </h2>
      <p v-if="featured">{{ t(entry.description, entry.descriptionEn) }}</p>
      <code v-else class="showcase-identifier">{{ entry.component }}</code>
    </div>
    <div class="demo-stage" :data-stage="entry.slug"
      :data-deferred-preview="!showDemo && !showAllPreviews && !firstPreviews.has(entry.slug) || undefined">
      <div class="demo-backdrop" aria-hidden="true"></div>
      <CatalogDemoPreview v-if="showDemo ? asyncPreviews.has(entry.slug) : showAllPreviews || firstPreviews.has(entry.slug)" :slug="entry.slug" />
      <ComponentDemo v-if="showDemo" :key="locale" :slug="entry.slug" />
    </div>
  </article>
</template>
