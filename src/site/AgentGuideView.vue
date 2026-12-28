<script setup lang="ts">
import { computed } from 'vue'
import { ArrowUpRight } from 'lucide-vue-next'
import CodeBlock from './CodeBlock.vue'
import { packageName } from './install'
import { t } from './locale'

const indexUrl = 'https://www.liquidglass-vue.cn/llms.txt'
const prompt = computed(() => t(
  `请在这个 Vue 项目中使用 ${packageName} 完成我描述的界面。先读取 ${indexUrl}，再打开所需组件的 Markdown 文档。按文档安装组件、导入样式，并根据项目已安装版本核对组件属性、事件和插槽。`,
  `Use ${packageName} to build the interface I describe in this Vue project. Read ${indexUrl} first and follow the Markdown links for the components you need. Follow the installation and styling instructions, then check props, events, and slots against the installed version.`,
))
</script>

<template>
  <article class="guide">
    <header class="page-head">
      <div class="breadcrumb">{{ t('开始使用', 'Getting started') }}</div>
      <h1>{{ t('AI 接入', 'For AI') }}</h1>
      <p>{{ t(
        '把文档索引或技能文件交给 Coding Agent，让它按实际 API 把 LiquidGlass-Vue 用到你的项目里。',
        'Give your coding agent the documentation index or skill so it can use LiquidGlass-Vue with the right APIs.',
      ) }}</p>
    </header>

    <section class="docs-section">
      <h2>{{ t('给 Agent 的文件', 'Resources for agents') }}</h2>
      <ul class="intro-components">
        <li>
          <a href="/llms.txt">
            <h3><code>llms.txt</code></h3>
            <ArrowUpRight :size="16" aria-hidden="true" />
            <p>{{ t('安装方式和中英文组件索引，每个条目都链接到可直接读取的 Markdown。', 'Installation instructions and a bilingual component index with links to plain Markdown pages.') }}</p>
          </a>
        </li>
        <li>
          <a href="/skills/liquidglass-vue/SKILL.txt">
            <h3><code>SKILL.md</code></h3>
            <ArrowUpRight :size="16" aria-hidden="true" />
            <p>{{ t('预览技能文件，了解如何选组件、核对 API 并使用示例。', 'Preview the skill for component selection, API checks, and examples.') }}</p>
          </a>
        </li>
        <li>
          <a href="/agent/index.json">
            <h3><code>agent/index.json</code></h3>
            <ArrowUpRight :size="16" aria-hidden="true" />
            <p>{{ t('按组件名查询包版本、用途、中英文文档和在线示例。', 'Look up the package version, component names, bilingual docs and live demos.') }}</p>
          </a>
        </li>
        <li>
          <a href="/llms-full.txt">
            <h3><code>llms-full.txt</code></h3>
            <ArrowUpRight :size="16" aria-hidden="true" />
            <p>{{ t('一次读取全部中英文指南、组件 API 和代码示例。', 'Read all guides, component APIs and examples in both languages in one file.') }}</p>
          </a>
        </li>
      </ul>
    </section>

    <section class="docs-section agent-prompt">
      <h2>{{ t('复制给 Coding Agent', 'Copy for your coding agent') }}</h2>
      <CodeBlock :code="prompt" language="text" :label="t('提示词', 'Prompt')" />
    </section>
  </article>
</template>

<style scoped>
.agent-prompt :deep(pre) { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
