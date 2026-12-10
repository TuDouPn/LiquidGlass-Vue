<script setup lang="ts">
import { ArrowUpRight, Box } from 'lucide-vue-next'
import type { catalog } from './catalog'
import ComponentDemo from './ComponentDemo.vue'

defineProps<{ entry: (typeof catalog)[number] }>()
</script>

<template>
  <article class="showcase-card">
    <div class="demo-stage" :data-stage="entry.slug">
      <ComponentDemo :slug="entry.slug" />
    </div>
    <RouterLink class="card-caption" :to="'/components/' + entry.slug">
      <span class="card-icon"><Box :size="17" aria-hidden="true" /></span>
      <span class="card-label"><strong>{{ entry.name }}</strong><code>{{ entry.component }}</code></span>
      <ArrowUpRight class="card-arrow" :size="17" aria-hidden="true" />
    </RouterLink>
  </article>
</template>
