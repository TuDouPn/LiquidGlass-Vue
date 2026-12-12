<script setup lang="ts">
import { ArrowUpRight } from 'lucide-vue-next'
import type { catalog } from './catalog'
import ComponentDemo from './ComponentDemo.vue'
import { locale, t } from './locale'

defineProps<{ entry: (typeof catalog)[number]; featured?: boolean; showDemo: boolean }>()
</script>

<template>
  <article class="showcase-card" :class="{ 'showcase-featured': featured }">
    <div class="showcase-caption">
      <code v-if="featured" class="showcase-identifier">{{ entry.component }}</code>
      <h2>
        <RouterLink class="showcase-link" :to="'/components/' + entry.slug">
          <span>{{ t(entry.name, entry.englishName) }}</span>
          <span class="showcase-arrow"><ArrowUpRight :size="17" aria-hidden="true" /></span>
        </RouterLink>
      </h2>
      <p v-if="featured">{{ t(entry.description, entry.descriptionEn) }}</p>
      <code v-else class="showcase-identifier">{{ entry.component }}</code>
    </div>
    <div class="demo-stage" :data-stage="entry.slug">
      <div class="demo-backdrop" aria-hidden="true"></div>
      <ComponentDemo v-if="showDemo" :key="locale" :slug="entry.slug" />
      <div v-else-if="featured" class="catalog-carousel-preview" aria-hidden="true"><strong>{{ t('极光紫', 'Aurora violet') }}</strong></div>
    </div>
  </article>
</template>
