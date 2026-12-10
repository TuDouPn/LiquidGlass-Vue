<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref } from 'vue'
import { ArrowRight } from 'lucide-vue-next'
import { useRouter } from 'vue-router'
import { GlassSlideToConfirm, sweepFrom, sweepPage } from '../components'
import { pullPage } from '../components/upstream/glass-sweep'
import { catalog } from './catalog'
import HeroGlass from './HeroGlass.vue'
import HomeInstall from './HomeInstall.vue'

const router = useRouter()
const entrance = ref<HTMLElement>()
const sweepOrigin = 'center'
let stopPull: (() => void) | undefined
const features = [
  { value: 'UI SDK', title: '键盘与焦点管理', description: 'Vue 版 UI SDK 为控件提供键盘操作、焦点管理和 ARIA 语义。' },
  { value: '1', title: '共享 WebGL2 上下文', description: '页面上的玻璃组件共享渲染器，只在画面需要更新时绘制。' },
  { value: 'CSS', title: '在更多浏览器中使用', description: '浏览器无法使用 WebGL2 时，组件会以 CSS 样式显示，依然可以操作。' },
]

function sliderElement() {
  return entrance.value?.querySelector('[role="slider"]')
}

onMounted(() => {
  const slider = sliderElement()
  if (slider) stopPull = pullPage(slider, sweepOrigin)
})
onUnmounted(() => stopPull?.())

function explore() {
  const slider = sliderElement()
  const change = async () => {
    if (router.currentRoute.value.path !== '/' || (slider && !slider.isConnected)) return
    await router.push('/components')
    await nextTick()
    document.getElementById('main')?.focus({ preventScroll: true })
  }

  if (slider && sweepPage({ ...sweepFrom(slider, sweepOrigin), work: Promise.resolve(), change })) return
  return change()
}
</script>

<template>
  <section class="hero" aria-labelledby="hero-title">
    <HeroGlass />
    <div class="page-wrap hero-inner">
      <h1 id="hero-title">让界面流动起来。</h1>
      <p>用 WebGL2 绘制的 Vue 3 液态玻璃组件。</p>
      <div ref="entrance" class="hero-entrance">
        <div data-sweep-keep>
          <GlassSlideToConfirm
            label="滑动探索"
            pending-label="正在打开"
            success-label="正在打开"
            :fill="false"
            :hint="false"
            size="lg"
            :on-confirm="explore"
          />
        </div>
      </div>
    </div>
  </section>

  <section class="home-section" aria-labelledby="home-index-title">
    <div class="page-wrap home-index">
      <h2 id="home-index-title">组件一览<span>。每个组件各司其职，从按钮到页面过渡。</span></h2>
      <nav aria-label="首页组件索引">
        <ul>
          <li v-for="entry in catalog" :key="entry.slug">
            <RouterLink :to="'/components/' + entry.slug">{{ entry.name }}</RouterLink>
          </li>
          <li>
            <RouterLink class="home-index-all" to="/components">全部组件 <ArrowRight :size="15" aria-hidden="true" /></RouterLink>
          </li>
        </ul>
      </nav>
    </div>
  </section>

  <section class="home-section" aria-labelledby="home-features-title">
    <div class="page-wrap home-features">
      <h2 id="home-features-title">轻量接入 Vue 项目</h2>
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
