<script setup lang="ts">
import { ArrowRight } from 'lucide-vue-next'
import { catalog } from './catalog'
</script>

<template>
  <article class="guide">
    <header class="page-head">
      <div class="breadcrumb">开始使用</div>
      <h1>简介</h1>
      <p>LiquidGlass-Vue 是一套 Vue 3 液态玻璃组件库。它沿用原版 Liquid Glass 的 WebGL2 引擎，实时折射控件背后的页面内容。</p>
    </header>
    <section class="docs-section">
      <h2>设计与实现</h2>
      <p>每个组件围绕一个交互动作设计。Button 用来触发操作，Tabs 用来切换视图，Slide to Confirm 用来确认需要谨慎执行的操作。</p>
      <p>玻璃效果由引擎绘制，组件的状态通过 Vue 的属性、事件和双向绑定管理。LiquidGlass-Vue 采用 MIT 许可。</p>
      <RouterLink class="text-link" to="/guide">安装与引入 <ArrowRight :size="16" aria-hidden="true" /></RouterLink>
    </section>
    <section class="docs-section">
      <h2>全部 {{ catalog.length }} 个组件</h2>
      <ul class="intro-components">
        <li v-for="entry in catalog" :key="entry.slug">
          <RouterLink :to="'/components/' + entry.slug">
            <h3><span lang="en">{{ entry.englishName }}</span> <small>{{ entry.name }}</small></h3>
            <ArrowRight :size="16" aria-hidden="true" />
            <p>{{ entry.description }}</p>
          </RouterLink>
        </li>
      </ul>
    </section>
  </article>
</template>
