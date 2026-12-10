<script setup lang="ts">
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
          <h2 id="home-install-title">安装并开始使用</h2>
          <p>先从源码打包，再安装到你的 Vue 3.5 项目。导入组件和样式，就可以使用。</p>
        </header>
        <div class="home-install-columns">
          <div class="home-install-command">
            <InstallCommand />
            <p>在 Vue 项目目录运行命令，并按实际位置调整安装包路径。</p>
            <RouterLink class="text-link" :to="{ path: '/guide', hash: '#pack' }">
              查看打包与安装步骤 <ArrowRight :size="15" aria-hidden="true" />
            </RouterLink>
          </div>
          <CodeBlock class="home-install-example" :code="toolbarExample" label="Toolbar.vue" icon-only />
        </div>
      </div>
    </div>
  </section>
</template>
