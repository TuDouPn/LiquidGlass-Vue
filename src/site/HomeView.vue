<script setup lang="ts">
import { t, pagePath, sitePath } from './locale'
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { ArrowRight } from 'lucide-vue-next'
import { useRouter } from 'vue-router'
import { GlassSlideToConfirm, sweepFrom } from '../components'
import { pullPage, sweepPageForNavigation } from '../components/upstream/glass-sweep'
import { catalog } from './catalog'
import { catalogDemos } from './catalog-demos'
import HeroScene from './HeroScene.vue'
import HomeOrbit from './HomeOrbit.vue'
import { siteSweep } from './site-sweep'
import HomeInstall from './HomeInstall.vue'

const interactive = !import.meta.env.SSR
const router = useRouter()
const entrance = ref<HTMLElement>()
const sweepOrigin = 'center'
let stopPull: (() => void) | undefined
const features = computed(() => [
  { value: 'UI SDK', title: t('键盘与焦点管理', 'Keyboard and focus'), description: t('Vue 版 UI SDK 为控件提供键盘操作、焦点管理和 ARIA 语义。', 'The Vue UI SDK handles keyboard interaction, focus, and ARIA semantics.') },
  { value: '1', title: t('共享 WebGL2 上下文', 'Shared WebGL2 context'), description: t('页面上的玻璃组件共享渲染器，只在画面需要更新时绘制。', 'Glass components share a renderer that draws when the scene changes.') },
  { value: 'CSS', title: t('在更多浏览器中使用', 'Works in more browsers'), description: t('浏览器无法使用 WebGL2 时，组件会以 CSS 样式显示，依然可以操作。', 'Components fall back to interactive CSS styles when WebGL2 is unavailable.') },
])

function sliderElement() {
  return entrance.value?.querySelector('[data-glass-value]')
}

onMounted(() => {
  const slider = sliderElement()
  if (slider) stopPull = pullPage(slider, sweepOrigin)
})
onUnmounted(() => stopPull?.())

function preloadCatalogDemos() {
  return Promise.allSettled([
    import('./ComponentsView.vue'),
    ...Object.values(catalogDemos).map(demo => demo.preload()),
  ])
}

function explore() {
  const slider = sliderElement()
  const change = async () => {
    if (pagePath(router.currentRoute.value.path) !== '/' || (slider && !slider.isConnected)) return
    await router.push(sitePath('/components'))
    await nextTick()
    document.getElementById('main')?.focus({ preventScroll: true })
  }

  if (slider && sweepPageForNavigation({ ...sweepFrom(slider, sweepOrigin), tune: siteSweep, work: preloadCatalogDemos(), change })) return
  return change()
}
</script>

<template>
  <HeroScene>
    <div class="hero-inner">
      <h1 id="hero-title"><span>LiquidGlass</span> <span>Vue</span></h1>
      <p>{{ t('为 Vue 3 打造的液态玻璃组件库。', 'Liquid glass components for Vue 3.') }}</p>
      <div ref="entrance" class="hero-entrance" @pointerdown.once.passive="preloadCatalogDemos" @focusin.once="preloadCatalogDemos">
        <RouterLink v-if="!interactive" class="hero-guide" :to="sitePath('/components')">{{ t('浏览组件', 'Explore components') }}</RouterLink>
        <div v-else data-sweep-keep>
          <GlassSlideToConfirm
            :label="t('滑动浏览组件', 'Slide to explore')"
            :pending-label="t('正在打开', 'Opening')"
            :success-label="t('正在打开', 'Opening')"
            :fill="false"
            :hint="false"
            :shimmer="false"
            size="lg"
            :on-confirm="explore"
          />
        </div>
        <RouterLink class="hero-guide" :to="sitePath('/guide')">{{ t('快速开始', 'Quick start') }} <ArrowRight :size="17" aria-hidden="true" /></RouterLink>
      </div>
    </div>
  </HeroScene>

  <HomeOrbit v-if="interactive" />

  <section class="home-section" aria-labelledby="home-index-title">
    <div class="page-wrap home-index">
      <h2 id="home-index-title">{{ t('组件一览', 'Component index') }}<span>{{ t('。每个组件各司其职，从按钮到页面过渡。', '. From buttons to page transitions.') }}</span></h2>
      <nav :aria-label="t('首页组件索引', 'Homepage component index')">
        <ul>
          <li v-for="entry in catalog" :key="entry.slug">
            <RouterLink :to="sitePath('/components/' + entry.slug)">{{ t(entry.name, entry.englishName) }}</RouterLink>
          </li>
          <li>
            <RouterLink class="home-index-all" :to="sitePath('/components')">{{ t('全部组件', 'All components') }} <ArrowRight :size="15" aria-hidden="true" /></RouterLink>
          </li>
        </ul>
      </nav>
    </div>
  </section>

  <section class="home-section" aria-labelledby="home-features-title">
    <div class="page-wrap home-features">
      <h2 id="home-features-title">{{ t('轻量接入 Vue 项目', 'Easy to add to Vue') }}</h2>
      <ul>
        <li v-for="feature in features" :key="feature.value">
          <span class="home-feature-value">{{ feature.value }}</span>
          <h3>{{ feature.title }}</h3>
          <p>{{ feature.description }}</p>
        </li>
      </ul>
    </div>
  </section>

  <HomeInstall />
</template>
