<script setup lang="ts">
import { ArrowRight } from 'lucide-vue-next'
import { catalog } from './catalog'
</script>

<template>
  <article class="guide">
    <header class="page-head">
      <div class="breadcrumb">开始使用</div>
      <h1>简介</h1>
      <p>LiquidGlass-Vue 是一套开源的 Vue 3 液态玻璃组件库，涵盖按钮、表单控件、浮层、反馈和页面转场。组件可以按需引入，用在工具栏、设置面板或其他需要交互反馈的界面中。</p>
      <p>项目沿用<a class="docs-inline-link" href="https://liquidglass.onemorethink.dev/" target="_blank" rel="noopener noreferrer">原版</a> Liquid Glass 的 WebGL2 引擎。玻璃会实时折射背后的颜色、图案与文字，边缘带有高光和轻微的色散。背景移动时，玻璃中的内容也会跟着变化。</p>
    </header>
    <section class="docs-section">
      <h2>设计与实现</h2>
      <p>每个组件围绕一个交互动作设计。Button 按下时会轻微变形，Tabs 的玻璃选中项会滑到新位置，Slide to Confirm 则要把滑块拉到末端才会确认，提前松手会弹回。</p>
      <p>玻璃效果由引擎绘制，组件状态通过 Vue 的属性、事件和双向绑定管理。组件页提供可操作的预览、可复制的代码和 API 说明。LiquidGlass-Vue 采用 MIT 许可。</p>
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
