<script setup lang="ts">
import { ArrowRight } from 'lucide-vue-next'
import CodeBlock from './CodeBlock.vue'
import { archiveName, installCommands, packageName } from './install'

const buttonExample = `<script setup lang="ts">
import { GlassButton } from '${packageName}'
<\/script>

<template>
  <GlassButton material="tinted" class="bg-[#3291FF] text-white">开始使用</GlassButton>
</template>`
</script>

<template>
  <article class="guide">
    <header class="page-head">
      <div class="breadcrumb">开始使用</div>
      <h1>安装与引入</h1>
      <p>在 Vue 3.5 项目中安装 LiquidGlass-Vue，并引入第一个组件。</p>
    </header>
    <section class="docs-section">
      <h2>安装并引入样式</h2>
      <p>在 Vue 项目目录中运行安装命令。</p>
      <CodeBlock language="shellscript" :code="installCommands.npm" />
      <p>在应用入口（例如 <code>main.ts</code>）引入组件样式。</p>
      <CodeBlock language="typescript" :code="`import '${packageName}/style.css'`" />
    </section>
    <section id="usage" class="docs-section">
      <h2>使用 Vue 组件</h2>
      <CodeBlock :code="buttonExample" />
      <p>浏览组件文档了解 <code>v-model</code>、事件和插槽，或者直接复制在线演示的用法。</p>
      <RouterLink class="text-link" to="/components">查看组件目录 <ArrowRight :size="16" aria-hidden="true" /></RouterLink>
    </section>
    <section id="pack" class="docs-section">
      <h2>构建本地安装包</h2>
      <p>在 LiquidGlass-Vue 源码目录运行这些命令可以生成 <code>{{ archiveName }}</code>。</p>
      <CodeBlock language="shellscript" code="npm ci&#10;npm run build:lib&#10;npm pack" />
      <p>把安装包复制到 Vue 项目目录，然后安装。</p>
      <CodeBlock language="shellscript" :code="`npm install ./${archiveName}`" />
    </section>
    <section id="license" class="docs-section">
      <h2>开源许可</h2>
      <p>LiquidGlass-Vue 与移植的上游源码均采用 MIT 许可。项目根目录的 <code>LICENSE</code> 和 <code>LICENSE.upstream</code> 保留许可及版权声明。</p>
    </section>
  </article>
</template>
