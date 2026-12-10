<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, ChevronRight } from 'lucide-vue-next'
import { useRoute } from 'vue-router'
import { catalog } from './catalog'
import { componentDocs, componentExamples } from './component-docs'
import CodeBlock from './CodeBlock.vue'
import ExamplePanel from './ExamplePanel.vue'
import InstallCommand from './InstallCommand.vue'
import { packageName } from './install'

const route = useRoute()
const index = computed(() => catalog.findIndex(item => item.slug === route.params.slug))
const entry = computed(() => catalog[index.value])
const docs = computed(() => entry.value && componentDocs[entry.value.slug])
const primary = computed(() => entry.value && componentExamples[entry.value.slug])
const example = computed(() => entry.value && componentExamples[entry.value.slug + '-variants'])
const previous = computed(() => catalog[index.value - 1])
const next = computed(() => catalog[index.value + 1])
const allSections = [
  { id: 'installation', label: '安装' },
  { id: 'usage', label: '用途' },
  { id: 'examples', label: '例子' },
  { id: 'api', label: 'API 参考' },
  { id: 'accessibility', label: '可达性' },
] as const
const sections = computed(() => example.value ? allSections : allSections.filter(section => section.id !== 'examples'))
const activeSection = ref<(typeof allSections)[number]['id']>('installation')
const article = ref<HTMLElement>()
let frame = 0
let resizeObserver: ResizeObserver | undefined

const importCode = computed(() => {
  const names = entry.value?.slug === 'sweep' ? 'sweepPage, sweepFrom'
    : entry.value?.slug === 'toast' ? 'GlassToaster, toast'
    : entry.value?.component
  return `import { ${names} } from '${packageName}'\nimport '${packageName}/style.css'`
})

function measureSection() {
  if (frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    const threshold = (document.querySelector('header.site-header')?.getBoundingClientRect().bottom ?? 0) + 80
    const visible = [...sections.value].reverse().find(({ id }) =>
      (article.value?.querySelector('#' + id)?.getBoundingClientRect().top ?? Infinity) <= threshold)
    activeSection.value = visible?.id ?? 'installation'
  })
}

watch(() => [route.path, route.hash], measureSection, { flush: 'post' })
onMounted(() => {
  window.addEventListener('scroll', measureSection, { passive: true })
  window.addEventListener('resize', measureSection)
  resizeObserver = new ResizeObserver(measureSection)
  if (article.value) resizeObserver.observe(article.value)
  measureSection()
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', measureSection)
  window.removeEventListener('resize', measureSection)
  resizeObserver?.disconnect()
  cancelAnimationFrame(frame)
})

</script>

<template>
  <article v-if="entry && docs && primary" id="component-top" ref="article" class="docs-article">
    <header class="docs-heading">
      <div class="breadcrumb"><RouterLink to="/components">组件</RouterLink><ChevronRight :size="14" aria-hidden="true" /><span>{{ entry.category }}</span></div>
      <div class="page-head"><h1>{{ entry.name }}</h1><code class="component-name">{{ entry.component }}</code><p>{{ entry.description }}</p></div>
    </header>
    <nav class="docs-toc" aria-label="在本页">
      <h2>在本页</h2>
      <ul>
        <li v-for="section in sections" :key="section.id">
          <RouterLink :to="{ path: route.path, hash: '#' + section.id }"
            :aria-current="activeSection === section.id ? 'location' : undefined"
            active-class="" exact-active-class="">{{ section.label }}</RouterLink>
        </li>
      </ul>
      <RouterLink class="docs-to-top" :to="{ path: route.path, hash: '#component-top' }">
        <ArrowUp :size="15" aria-hidden="true" /> 返回顶部
      </RouterLink>
    </nav>
    <div class="docs-body">
      <section class="docs-primary" aria-label="主要预览">
        <ExamplePanel :key="entry.slug" v-bind="primary" :slug="entry.slug" :filename="entry.slug + '.vue'" label="主要预览" />
      </section>
      <section id="installation" class="docs-section">
        <h2>安装</h2>
        <p>若项目尚未安装 LiquidGlass-Vue，先<RouterLink class="docs-inline-link" :to="{ path: '/guide', hash: '#pack' }">构建本地安装包</RouterLink>，再在 Vue 项目中运行安装命令。路径按实际位置调整。</p>
        <InstallCommand />
      </section>
      <section id="usage" class="docs-section">
        <h2>用途</h2>
        <p>{{ docs.use }}</p>
        <CodeBlock :code="importCode" language="typescript" />
      </section>
      <section v-if="example" id="examples" class="docs-section">
        <h2>例子</h2>
        <h3 v-if="'example' in docs" class="docs-example-title">{{ docs.example }}</h3>
        <ExamplePanel :key="entry.slug" v-bind="example" :slug="entry.slug" :filename="entry.slug + '-variants.vue'" label="例子预览" />
        <p v-if="entry.slug === 'button'">每行对比一个属性。按住一枚开启拉动的按钮，再移向同一行的相邻按钮，可以观察玻璃形变。</p>
        <a class="docs-source" :href="'https://liquidglass.onemorethink.dev/docs/' + entry.slug">
          查看原版示例 <ArrowUpRight :size="14" aria-hidden="true" />
        </a>
      </section>
      <section id="api" class="docs-section">
        <h2>API 参考</h2>
        <div class="api-table">
          <table><thead><tr><th scope="col">名称</th><th scope="col">类型</th><th scope="col">说明</th></tr></thead>
            <tbody><tr v-for="row in docs.api" :key="row[0]"><th scope="row"><code>{{ row[0] }}</code></th><td><code>{{ row[1] }}</code></td><td>{{ row[2] }}</td></tr></tbody>
          </table>
        </div>
      </section>
      <section id="accessibility" class="docs-section">
        <h2>可达性</h2>
        <ul class="docs-accessibility">
          <li v-for="note in docs.accessibility" :key="note">{{ note }}</li>
        </ul>
      </section>
      <nav class="docs-neighbors" aria-label="相邻组件">
        <RouterLink v-if="previous" :to="'/components/' + previous.slug"><ArrowLeft :size="16" aria-hidden="true" /> {{ previous.name }}</RouterLink>
        <RouterLink v-if="next" :to="'/components/' + next.slug">{{ next.name }} <ArrowRight :size="16" aria-hidden="true" /></RouterLink>
      </nav>
    </div>
  </article>
  <section v-else class="listing">
    <header class="page-head"><h1>组件不存在</h1><p>你可以回到组件目录查找。</p></header>
    <RouterLink to="/components" class="site-button button-primary">查看全部组件</RouterLink>
  </section>
</template>
