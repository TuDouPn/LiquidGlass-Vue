<script setup lang="ts">
import { ArrowUpRight } from 'lucide-vue-next'
import { t } from './locale'
import ownerAvatar from './contributors/TuDouPn.jpg'
import radioAvatar from './contributors/zhl2360074342.png'

// Keep the avatars available when visitors cannot reach GitHub.
const interactive = !import.meta.env.SSR
const contributors = [
  { login: 'TuDouPn', name: 'TheGW', avatar: ownerAvatar },
  { login: 'zhl2360074342', name: '十万', avatar: radioAvatar },
]
</script>

<template>
  <section class="contributors">
    <h2>{{ t('项目贡献者', 'Contributors') }}</h2>
    <a v-for="person in contributors" :key="person.login" :href="'https://github.com/' + person.login"
      target="_blank" rel="noopener noreferrer" :title="'GitHub · @' + person.login"
      :aria-label="person.name + ' · GitHub @' + person.login">
      <img v-if="interactive" :src="person.avatar" alt="" width="36" height="36" />
      {{ person.name }}
      <ArrowUpRight :size="14" aria-hidden="true" />
    </a>
  </section>
</template>

<style scoped>
.contributors { display: grid; gap: 8px; align-content: start; color: var(--quiet); }
h2 { font-size: 15px; font-weight: 640; margin: 0 0 4px; }
a { display: flex; gap: 10px; align-items: center; min-height: 44px; font-size: 14px; font-weight: 550; color: var(--ink); }
img { width: 36px; height: 36px; border-radius: 50%; box-shadow: 0 0 0 1px var(--line); }
svg { color: var(--quiet); }
a:hover, a:hover svg, a:focus-visible { color: var(--accent); }
@media (max-width: 1100px) {
  .contributors { display: flex; flex-wrap: wrap; column-gap: 22px; }
  h2 { width: 100%; }
}
</style>
