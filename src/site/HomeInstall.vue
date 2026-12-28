<script setup lang="ts">
import { t, sitePath } from './locale'
import { onMounted, onUnmounted, ref } from 'vue'
import { ArrowRight } from 'lucide-vue-next'
import CodeBlock from './CodeBlock.vue'
import InstallCommand from './InstallCommand.vue'
import { toolbarExample } from './install'

const section = ref<HTMLElement>()
const highlight = ref(false)
let observer: IntersectionObserver | undefined
onMounted(() => {
  observer = new IntersectionObserver(entries => {
    if (!entries[entries.length - 1].isIntersecting) return
    highlight.value = true
    observer?.disconnect()
  }, { rootMargin: '600px' })
  observer.observe(section.value!)
})
onUnmounted(() => observer?.disconnect())
</script>

<template>
  <section ref="section" class="home-section" aria-labelledby="home-install-title">
    <div class="page-wrap home-install">
      <div class="home-install-surface">
        <header>
          <h2 id="home-install-title">{{ t('安装并开始使用', 'Install and get started') }}</h2>
          <p>{{ t('在 Vue 3.5 项目中安装组件库，再导入组件和样式。', 'Install the library in Vue 3.5, then import the components and styles.') }}</p>
        </header>
        <div class="home-install-columns">
          <div class="home-install-command">
            <InstallCommand :highlight="highlight" />
            <RouterLink class="text-link" :to="sitePath('/guide')">
              {{ t('查看安装步骤', 'View installation steps') }} <ArrowRight :size="15" aria-hidden="true" />
            </RouterLink>
          </div>
          <CodeBlock class="home-install-example" :code="toolbarExample" :language="highlight ? 'vue' : 'text'" label="Toolbar.vue" icon-only />
        </div>
      </div>
    </div>
  </section>
</template>
