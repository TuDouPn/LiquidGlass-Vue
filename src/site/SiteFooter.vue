<script setup lang="ts">
import { ArrowUpRight } from 'lucide-vue-next'
import { catalog } from './catalog'

const core = ['button', 'action-button', 'tabs', 'card', 'slider', 'switch']
const more = ['badge', 'slide-to-confirm', 'select', 'button-group', 'dropdown-menu']
const coreComponents = catalog.filter(entry => core.includes(entry.slug))
const moreComponents = catalog.filter(entry => more.includes(entry.slug))
</script>

<template>
  <footer class="site-footer">
    <div class="page-wrap footer-inner">
      <div class="footer-brand">
        <RouterLink class="wordmark" to="/" aria-label="LiquidGlass-Vue 首页">LiquidGlass-Vue</RouterLink>
        <p>基于 WebGL2 实时渲染的 Vue 3 液态玻璃组件库。</p>
      </div>
      <nav class="footer-nav" aria-label="页脚导航">
        <div class="footer-docs">
          <h2>文档</h2>
          <ul>
            <li><RouterLink to="/guide/introduction">简介</RouterLink></li>
            <li><RouterLink to="/guide">安装与引入</RouterLink></li>
            <li><RouterLink to="/components/sweep">光学波浪转场</RouterLink></li>
            <li><RouterLink :to="{ path: '/guide', hash: '#license' }">MIT 开源许可</RouterLink></li>
            <li><a href="https://github.com/bilalgursen/liquid-glass">上游源码 <ArrowUpRight :size="13" aria-hidden="true" /></a></li>
          </ul>
        </div>
        <div>
          <h2>核心组件</h2>
          <ul>
            <li v-for="entry in coreComponents" :key="entry.slug">
              <RouterLink :to="'/components/' + entry.slug"><span lang="en">{{ entry.englishName }}</span> <small>{{ entry.name }}</small></RouterLink>
            </li>
          </ul>
        </div>
        <div>
          <h2>更多组件</h2>
          <ul>
            <li v-for="entry in moreComponents" :key="entry.slug">
              <RouterLink :to="'/components/' + entry.slug"><span lang="en">{{ entry.englishName }}</span> <small>{{ entry.name }}</small></RouterLink>
            </li>
            <li><RouterLink to="/components">全部组件</RouterLink></li>
          </ul>
        </div>
      </nav>
    </div>
  </footer>
</template>
