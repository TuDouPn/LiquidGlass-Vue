<script setup lang="ts">
import { t } from './locale'
import { ArrowRight } from 'lucide-vue-next'
import CodeBlock from './CodeBlock.vue'
import InstallCommand from './InstallCommand.vue'
import { toolbarExample } from './install'
</script>

<template>
  <section class="home-section" aria-labelledby="home-install-title">
    <div class="page-wrap home-install">
      <div class="home-install-surface">
        <header>
          <h2 id="home-install-title">{{ t('安装并开始使用', 'Install and get started') }}</h2>
          <p>{{ t('在 Vue 3.5 项目中安装组件库，再导入组件和样式。', 'Install the library in Vue 3.5, then import the components and styles.') }}</p>
        </header>
        <div class="home-install-columns">
          <div class="home-install-command">
            <InstallCommand />
            <RouterLink class="text-link" to="/guide">
              {{ t('查看安装步骤', 'View installation steps') }} <ArrowRight :size="15" aria-hidden="true" />
            </RouterLink>
          </div>
          <CodeBlock class="home-install-example" :code="toolbarExample" label="Toolbar.vue" icon-only />
        </div>
      </div>
    </div>
  </section>
</template>
