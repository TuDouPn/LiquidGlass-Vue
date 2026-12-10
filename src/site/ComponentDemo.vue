<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { ArrowUpRight, AudioLines, BookOpen, Box, Cloud, Sparkles } from 'lucide-vue-next'
import {
  GlassAccordion, GlassActionButton, GlassButton, GlassButtonGroup, GlassCard,
  GlassCheckbox, GlassDateReel, GlassDialog, GlassDropdownMenu, GlassInput, GlassMenu,
  GlassPopover, GlassSearch, GlassSelect, GlassSlider, GlassSlideToConfirm, GlassSwitch,
  GlassTabs, sweepFrom, sweepPage, toast,
} from '../components'
import BadgeExample from './examples/badge.vue'

defineProps<{ slug: string }>()

const saved = ref(false)
const tabs = ref('周')
const enabled = ref(true)
const amount = ref(68)
const checked = ref(false)
const selected = ref('夜色')
const action = ref<InstanceType<typeof GlassActionButton>>()
const slide = ref<InstanceType<typeof GlassSlideToConfirm>>()
const slideDone = ref(false)
const actionDone = ref(false)
const saveAction = () => new Promise<void>(resolve => setTimeout(resolve, 700))
const picked = ref('')
const query = ref('')
const email = ref('')
const dialog = ref(false)
const open = ref<string[]>([])
const date = ref('2026-12-10')
const alternate = ref(false)
const sweeping = ref(false)
const options = (...labels: string[]) => labels.map(label => ({ value: label, label }))
const tabOptions = options('日', '周', '月')
const searchLayers = [
  { value: 'components', label: '组件', icon: Box, items: [
    { value: 'button', label: '玻璃按钮' }, { value: 'card', label: '玻璃卡片' },
    { value: 'selection', label: '分段切换' },
  ] },
  { value: 'guide', label: '指南', icon: BookOpen, items: [
    { value: 'material', label: '玻璃材质' }, { value: 'start', label: '快速开始' },
  ] },
]
const sections = [
  { value: 'motion', title: '动态折射', content: '玻璃边缘模拟光线的偏折。' },
  { value: 'style', title: '自定义样式', content: '组件颜色通过 CSS 变量调整。' },
]

function sweep(event: MouseEvent) {
  if (sweeping.value) return
  const control = event.currentTarget
  if (!(control instanceof HTMLElement)) return
  sweeping.value = true
  const change = async () => {
    alternate.value = !alternate.value
    await nextTick()
    sweeping.value = false
  }
  const work = Promise.resolve()
  if (!sweepPage({ ...sweepFrom(control), work, change })) void change()
}
</script>

<template>
  <div class="demo-backdrop" aria-hidden="true"></div>
  <div class="demo-content">
    <template v-if="slug === 'button'">
      <GlassButton @click="saved = !saved">
        <Sparkles :size="17" aria-hidden="true" />{{ saved ? '已点亮' : '点亮灵感' }}<ArrowUpRight v-if="!saved" :size="15" aria-hidden="true" />
      </GlassButton>
    </template>
    <div v-else-if="slug === 'tabs'" class="demo-stack demo-segments">
      <GlassTabs v-model="tabs" :options="tabOptions" label="时间范围" />
      <span class="demo-state" aria-live="polite">当前视图 · {{ tabs }}</span>
    </div>
    <template v-else-if="slug === 'switch'">
      <div class="demo-switch">
        <AudioLines :size="20" aria-hidden="true" :class="{ 'switch-lit': enabled }" />
        <GlassSwitch v-model="enabled" label="环境光" />
      </div>
    </template>
    <GlassCard v-else-if="slug === 'card'" class="demo-weather px-4 py-3">
      <Cloud :size="21" aria-hidden="true" />
      <strong>18°</strong><span>杭州 · 多云</span>
    </GlassCard>
    <GlassSlider v-else-if="slug === 'slider'" v-model="amount" label="折射强度" />
    <div v-else-if="slug === 'slide-to-confirm'" class="demo-stack demo-full max-w-xs">
      <GlassSlideToConfirm ref="slide" label="滑动解锁" @confirm="slideDone = true" />
      <button v-if="slideDone" class="demo-reset" type="button" @click="slide?.reset(); slideDone = false">还原演示</button>
    </div>
    <div v-else-if="slug === 'action-button'" class="demo-stack">
      <GlassActionButton ref="action" label="提交更改" pending-label="正在提交" success-label="已完成" :action="saveAction" @success="actionDone = true" />
      <button v-if="actionDone" class="demo-reset" type="button" @click="action?.reset(); actionDone = false">还原演示</button>
    </div>
    <BadgeExample v-else-if="slug === 'badge'" />
    <GlassCheckbox v-else-if="slug === 'checkbox'" v-model="checked" label="记住此设备" />
    <GlassSelect v-else-if="slug === 'select'" v-model="selected" :options="options('夜色', '日光', '跟随系统')" label="显示主题" />
    <div v-else-if="slug === 'button-group'" class="demo-stack">
      <GlassButtonGroup :options="options('撤销', '重做', '复制')" label="编辑工具栏" @select="picked = $event" />
      <span v-if="picked" class="demo-state" aria-live="polite">已选择 {{ picked }}</span>
    </div>
    <div v-else-if="slug === 'dropdown-menu'" class="demo-stack">
      <GlassDropdownMenu :items="options('分享链接', '添加收藏', '创建副本')" label="更多操作" @select="picked = $event" />
      <span v-if="picked" class="demo-state" aria-live="polite">已选择 {{ picked }}</span>
    </div>
    <GlassPopover v-else-if="slug === 'popover'" label="材质说明" trigger="查看材质">
      <div class="demo-popover"><strong>透明玻璃</strong><p>微微磨砂，保留背景的层次。</p></div>
    </GlassPopover>
    <div v-else-if="slug === 'menu'" class="demo-stack">
      <GlassMenu :items="[...options('打开', '重命名'), { value: '打开方式', label: '打开方式', items: options('预览', '文本编辑器') }, { value: '删除', label: '删除', disabled: true }]" label="文件" @select="picked = $event" />
      <span v-if="picked" class="demo-state" aria-live="polite">已选择 {{ picked }}</span>
    </div>
    <GlassSearch v-else-if="slug === 'search'" v-model="query" :layers="searchLayers" label="搜索组件" placeholder="试试输入「玻璃」" />
    <GlassInput v-else-if="slug === 'input'" v-model="email" label="电子邮箱" placeholder="name@example.com"
      type="email" :error="email && !email.includes('@') ? '请包含 @ 符号' : ''" />
    <template v-else-if="slug === 'dialog'">
      <GlassButton @click="dialog = true">打开对话框</GlassButton>
      <GlassDialog v-model="dialog" title="保存更改" description="你的更改将保存在当前设备。" cancel-label="取消" confirm-label="完成" />
    </template>
    <GlassAccordion v-else-if="slug === 'accordion'" v-model="open" :items="sections" />
    <GlassButton v-else-if="slug === 'toast'" @click="toast.success('已保存', { description: '你的更改已同步。' })">显示提示</GlassButton>
    <GlassDateReel v-else-if="slug === 'date-reel'" v-model="date" mode="date" label="到访日期" :start-year="2020" :end-year="2040" />
    <div v-else-if="slug === 'sweep'" class="demo-stack">
      <GlassButton :disabled="sweeping" @click="sweep">切换场景</GlassButton>
      <span class="demo-state" aria-live="polite">{{ alternate ? '场景二 · 黎明' : '场景一 · 夜色' }}</span>
    </div>
  </div>
</template>
