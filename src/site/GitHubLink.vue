<script setup lang="ts">
import { Github } from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import { repository } from '../../package.json'
import { locale, t } from './locale'

const repositoryUrl = repository.url.replace(/^git\+/, '').replace(/\.git$/, '')
const apiUrl = import.meta.env.VITE_GITHUB_STARS_ENDPOINT
  || repositoryUrl.replace('https://github.com/', 'https://api.github.com/repos/')
const cacheKey = `${repositoryUrl}:stars`
const cacheLifetime = 30 * 60 * 1000
const compactNumber = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })
const fullNumber = computed(() => new Intl.NumberFormat(locale.value))
const stars = ref<number | null>(null)
const label = computed(() => {
  const link = t('查看 GitHub 仓库', 'View GitHub repository')
  if (stars.value === null) return link
  const count = fullNumber.value.format(stars.value)
  return link + ' · ' + t(count + ' 个 Star', count + (stars.value === 1 ? ' star' : ' stars'))
})

onMounted(async () => {
  try {
    const cached = JSON.parse(localStorage.getItem(cacheKey) ?? 'null') as { count: number; fetchedAt: number } | null
    if (cached && Number.isSafeInteger(cached.count) && cached.count >= 0) {
      stars.value = cached.count
      if (Date.now() - cached.fetchedAt < cacheLifetime) return
    }
  } catch {}

  try {
    const response = await fetch(apiUrl)
    if (!response.ok) return
    const { stargazers_count: count } = await response.json() as { stargazers_count: unknown }
    if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0) return
    stars.value = count
    localStorage.setItem(cacheKey, JSON.stringify({ count, fetchedAt: Date.now() }))
  } catch {}
})
</script>

<template>
  <a :href="repositoryUrl" :aria-label="label" :title="label" target="_blank" rel="noopener noreferrer"
    class="header-button header-github">
    <Github :size="18" aria-hidden="true" />
    <span v-if="stars !== null" aria-hidden="true">{{ compactNumber.format(stars) }}</span>
  </a>
</template>
