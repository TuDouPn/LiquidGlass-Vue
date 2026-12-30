<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowRight } from 'lucide-vue-next'
import { locale, t, sitePath } from './locale'
import { guides } from './guide-index'
import { sections } from './guide-content'
import { repositoryUrl } from './repository'
import CodeBlock from './CodeBlock.vue'

const route = useRoute()
const guide = computed(() => guides.find(g => g.slug === route.meta.guide)!)
const content = computed(() => sections(guide.value.slug, locale.value === 'en'))
</script>

<template>
  <article class="guide technical-guide">
    <header class="page-head">
      <div class="breadcrumb">{{ t('技术指南', 'Technical guides') }}</div>
      <h1>{{ t(guide.title[0], guide.title[1]) }}</h1>
      <p>{{ t(guide.summary[0], guide.summary[1]) }}</p>
    </header>
    <section v-for="item in content" :key="item.title" class="docs-section">
      <h2>{{ item.title }}</h2>
      <p>{{ item.body }}</p>
      <CodeBlock v-if="item.code" :code="item.code" :language="item.code.startsWith('npm ') ? 'shellscript' : item.code.startsWith('import ') ? 'typescript' : 'vue'" />
      <RouterLink v-if="item.action" :to="sitePath(item.action[0])" class="text-link">
        {{ item.action[1] }} <ArrowRight :size="16" aria-hidden="true" />
      </RouterLink>
    </section>
    <p v-if="guide.slug === 'mobile-performance'" class="docs-section">
      <a class="docs-inline-link" :href="repositoryUrl + '/tree/v0.10.0/perf/results/slider-gpu-20261228'">{{ t('查看原始数据和复现方法', 'View the samples and reproduction steps') }}</a>
    </p>
  </article>
</template>

<style scoped>
.technical-guide { max-width: 780px; overflow-wrap: anywhere; }
.technical-guide h1 { font-size: clamp(32px, 4vw, 48px); text-wrap: balance; }
.technical-guide .text-link { margin-top: 12px; }
</style>
