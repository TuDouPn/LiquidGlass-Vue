<script setup lang="ts">
import { t, sitePath } from './locale'
import { computed } from 'vue'
import { ArrowRight } from 'lucide-vue-next'
import CodeBlock from './CodeBlock.vue'
import { archiveName, installCommands, packageName } from './install'

const buttonExample = computed(() => `<script setup lang="ts">
import { GlassButton } from '${packageName}'
<\/script>

<template>
  <GlassButton material="tinted" class="bg-[#3291FF] text-white">${t('开始使用', 'Get started')}</GlassButton>
</template>`)
</script>

<template>
  <article class="guide">
    <header class="page-head">
      <div class="breadcrumb">{{ t('开始使用', 'Getting started') }}</div>
      <h1>{{ t('安装与引入', 'Installation') }}</h1>
      <p>{{ t('在 Vue 3.5 项目中安装 LiquidGlass-Vue，并引入第一个组件。', 'Install LiquidGlass-Vue in a Vue 3.5 project and import your first component.') }}</p>
    </header>
    <section class="docs-section">
      <h2>{{ t('安装并引入样式', 'Install and import styles') }}</h2>
      <p>{{ t('在 Vue 项目目录中运行安装命令。', 'Run the installation command from your Vue project directory.') }}</p>
      <CodeBlock language="shellscript" :code="installCommands.npm" />
      <p>{{ t('在应用入口（例如', 'Import the component styles in your app entry point, such as') }} <code>main.ts</code>{{ t('）引入组件样式。', '.') }}</p>
      <CodeBlock language="typescript" :code="`import '${packageName}/style.css'`" />
    </section>
    <section id="usage" class="docs-section">
      <h2>{{ t('使用 Vue 组件', 'Use a Vue component') }}</h2>
      <CodeBlock :code="buttonExample" />
      <p>{{ t('浏览组件文档了解', 'Check the component docs for') }} <code>v-model</code>{{ t('、事件和插槽，或者直接复制在线演示的用法。', ', events, and slots, or copy code from a live example.') }}</p>
      <RouterLink class="text-link" :to="sitePath('/components')">{{ t('查看组件目录', 'Browse components') }} <ArrowRight :size="16" aria-hidden="true" /></RouterLink>
    </section>
    <section id="pack" class="docs-section">
      <h2>{{ t('构建本地安装包', 'Build a local package') }}</h2>
      <p>{{ t('在 LiquidGlass-Vue 源码目录运行这些命令可以生成', 'Run these commands in the LiquidGlass-Vue source directory to build') }} <code>{{ archiveName }}</code>{{ t('。', '.') }}</p>
      <CodeBlock language="shellscript" code="npm ci&#10;npm run build:lib&#10;npm pack" />
      <p>{{ t('把安装包复制到 Vue 项目目录，然后安装。', 'Copy the package into your Vue project, then install it.') }}</p>
      <CodeBlock language="shellscript" :code="`npm install ./${archiveName}`" />
    </section>
    <section id="license" class="docs-section">
      <h2>{{ t('开源许可', 'Open-source license') }}</h2>
      <p>{{ t('LiquidGlass-Vue 与移植的上游源码均采用 MIT 许可。项目根目录的', 'LiquidGlass-Vue and its upstream source are both MIT-licensed. The root') }} <code>LICENSE</code> {{ t('和', 'and') }} <code>LICENSE.upstream</code> {{ t('保留许可及版权声明。', 'files contain the license and copyright notices.') }}</p>
    </section>
  </article>
</template>
