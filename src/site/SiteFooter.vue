<script setup lang="ts">
import { t, sitePath } from './locale'
import { ArrowUpRight } from 'lucide-vue-next'
import { catalog } from './catalog'

const core = ['button', 'action-button', 'tabs', 'card', 'slider', 'switch']
const more = ['badge', 'slide-to-confirm', 'select', 'button-group', 'dropdown-menu']
const coreComponents = catalog.filter(entry => core.includes(entry.slug))
const moreComponents = catalog.filter(entry => more.includes(entry.slug))
</script>

<template>
  <Teleport to="#footer-links">
    <div class="page-wrap footer-inner">
      <div class="footer-brand">
        <RouterLink class="wordmark" :to="sitePath('/')" :aria-label="t('LiquidGlass-Vue 首页', 'LiquidGlass-Vue home')">LiquidGlass-Vue</RouterLink>
        <p>{{ t('基于 WebGL2 实时渲染的 Vue 3 液态玻璃组件库。', 'Liquid glass components for Vue 3, rendered in real time with WebGL2.') }}</p>
      </div>
      <nav class="footer-nav" :aria-label="t('页脚导航', 'Footer navigation')">
        <div class="footer-docs">
          <h2>{{ t('文档', 'Documentation') }}</h2>
          <ul>
            <li><RouterLink :to="sitePath('/guide/introduction')">{{ t('简介', 'Introduction') }}</RouterLink></li>
            <li><RouterLink :to="sitePath('/guide')">{{ t('安装与引入', 'Installation') }}</RouterLink></li>
            <li><RouterLink :to="sitePath('/playground')">{{ t('玻璃实验室', 'Glass Playground') }}</RouterLink></li>
            <li><RouterLink :to="sitePath('/components/sweep')">{{ t('光学波浪转场', 'Optical wave transition') }}</RouterLink></li>
            <li><RouterLink :to="{ path: sitePath('/guide'), hash: '#license' }">{{ t('MIT 开源许可', 'MIT license') }}</RouterLink></li>
            <li><a href="https://github.com/bilalgursen/liquid-glass">{{ t('上游源码', 'Upstream source') }} <ArrowUpRight :size="13" aria-hidden="true" /></a></li>
          </ul>
        </div>
        <div>
          <h2>{{ t('核心组件', 'Core components') }}</h2>
          <ul>
            <li v-for="entry in coreComponents" :key="entry.slug">
              <RouterLink :to="sitePath('/components/' + entry.slug)">{{ t(entry.name, entry.englishName) }}</RouterLink>
            </li>
          </ul>
        </div>
        <div>
          <h2>{{ t('更多组件', 'More components') }}</h2>
          <ul>
            <li v-for="entry in moreComponents" :key="entry.slug">
              <RouterLink :to="sitePath('/components/' + entry.slug)">{{ t(entry.name, entry.englishName) }}</RouterLink>
            </li>
            <li><RouterLink :to="sitePath('/components')">{{ t('全部组件', 'All components') }}</RouterLink></li>
          </ul>
        </div>
      </nav>
    </div>
  </Teleport>
</template>
