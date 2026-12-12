<script setup lang="ts">
import { ArrowUpRight } from 'lucide-vue-next'
import { onMounted, onUnmounted, ref } from 'vue'
import type { catalog } from './catalog'
import ComponentDemo from './ComponentDemo.vue'
import { locale, t } from './locale'

const props = defineProps<{ entry: (typeof catalog)[number]; featured?: boolean; deferDemo?: boolean }>()
const stage = ref<HTMLElement>()
const demoReady = ref(!props.deferDemo || typeof IntersectionObserver === 'undefined')
let observer: IntersectionObserver | undefined

onMounted(() => {
  if (demoReady.value || !stage.value) return
  observer = new IntersectionObserver(([entry]) => {
    if (!entry?.isIntersecting) return
    demoReady.value = true
    observer?.disconnect()
  }, { rootMargin: '240px 0px' })
  observer.observe(stage.value)
})

onUnmounted(() => observer?.disconnect())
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
    <div ref="stage" class="demo-stage" :data-stage="entry.slug">
      <div class="demo-backdrop" aria-hidden="true"></div>
      <ComponentDemo v-if="!deferDemo || demoReady" :key="locale" :slug="entry.slug" />
    </div>
  </article>
</template>
