<script setup lang="ts">
import { t, sitePath } from './locale'
import { ArrowRight } from 'lucide-vue-next'
import Contributors from './Contributors.vue'
import { catalog } from './catalog'
</script>

<template>
  <article class="docs-article introduction">
    <header class="page-head">
      <div class="breadcrumb">{{ t('开始使用', 'Getting started') }}</div>
      <h1>{{ t('简介', 'Introduction') }}</h1>
      <p>{{ t('LiquidGlass-Vue 是一套开源的 Vue 3 液态玻璃组件库，涵盖按钮、表单控件、浮层、反馈和页面转场。组件可以按需引入，用在工具栏、设置面板或其他需要交互反馈的界面中。', 'LiquidGlass-Vue is an open-source Vue 3 library with liquid glass buttons, form controls, overlays, feedback, and page transitions. Import the components you need for toolbars, settings panels, and other interactive interfaces.') }}</p>
      <p>{{ t('项目沿用', 'The project uses the ') }}<a class="docs-inline-link" href="https://liquidglass.onemorethink.dev/" target="_blank" rel="noopener noreferrer">{{ t('原版', 'original') }}</a> {{ t('Liquid Glass 的 WebGL2 引擎。玻璃会实时折射背后的颜色、图案与文字，边缘带有高光和轻微的色散。背景移动时，玻璃中的内容也会跟着变化。', 'Liquid Glass WebGL2 engine. The glass refracts colors, patterns, and text in real time, with highlights and subtle dispersion around the edges. Move the background to see the refraction change.') }}</p>
    </header>
    <section class="docs-section">
      <h2>{{ t('设计与实现', 'Design and implementation') }}</h2>
      <p>{{ t('每个组件围绕一个交互动作设计。Button 按下时会轻微变形，Tabs 的玻璃选中项会滑到新位置，Slide to Confirm 则要把滑块拉到末端才会确认，提前松手会弹回。', 'Each component is designed around an interaction. Buttons deform slightly when pressed. The selected tab slides into place. Slide to Confirm completes when the handle reaches the end and springs back if released early.') }}</p>
      <p>{{ t('玻璃效果由引擎绘制，组件状态通过 Vue 的属性、事件和双向绑定管理。组件页提供可操作的预览、可复制的代码和 API 说明。LiquidGlass-Vue 采用 MIT 许可。', 'The engine renders the glass while Vue props, events, and bindings manage state. Component pages include interactive previews, copyable code, and API details. LiquidGlass-Vue is released under the MIT license.') }}</p>
      <RouterLink class="text-link" :to="sitePath('/guide')">{{ t('安装与引入', 'Installation') }} <ArrowRight :size="16" aria-hidden="true" /></RouterLink>
    </section>
    <aside class="docs-rail"><Contributors /></aside>
    <section class="docs-section">
      <h2>{{ t('全部', 'All') }} {{ catalog.length }} {{ t('个组件', 'components') }}</h2>
      <ul class="intro-components">
        <li v-for="entry in catalog" :key="entry.slug">
          <RouterLink :to="sitePath('/components/' + entry.slug)">
            <h3>{{ t(entry.name, entry.englishName) }}</h3>
            <ArrowRight :size="16" aria-hidden="true" />
            <p>{{ t(entry.description, entry.descriptionEn) }}</p>
          </RouterLink>
        </li>
      </ul>
    </section>
  </article>
</template>
