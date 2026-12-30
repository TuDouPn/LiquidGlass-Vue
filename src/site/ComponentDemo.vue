<script setup lang="ts">
import { t, sitePath } from './locale'
import { nextTick, ref } from 'vue'
import { ArrowUpRight, AudioLines, BookOpen, Box, Ellipsis, Sparkles } from 'lucide-vue-next'
import {
  GlassAccordion, GlassThinkingOrbs, GlassActionButton, GlassButton, GlassButtonGroup,
  GlassCheckbox, GlassRadioGroup, GlassDateReel, GlassDialog, GlassDropdownMenu, GlassInput, GlassMenu,
  GlassMenuContent, GlassMenuItem, GlassMenuSeparator, GlassMenuTrigger,
  GlassPopover, GlassSearch, GlassSelect, GlassSlider, GlassSlideToConfirm, GlassSwitch,
  GlassSheet, GlassTabs, sweepFrom, sweepPage, toast,
} from '../components'
import BadgeExample from './examples/badge.vue'
import { catalogDemos } from './catalog-demos'

const TabBarExample = catalogDemos.tabBar.component
const CarouselExample = catalogDemos.carousel.component
const CardExample = catalogDemos.card.component
const SwipeListPreview = catalogDemos.swipeList.component

defineProps<{ slug: string }>()

const saved = ref(false)
const tabs = ref(t('周', 'Week'))
const enabled = ref(true)
const amount = ref(68)
const checked = ref(false)
const repeat = ref<string | null>('all')
const selected = ref(t('夜色', 'Night'))
const action = ref<InstanceType<typeof GlassActionButton>>()
const slide = ref<InstanceType<typeof GlassSlideToConfirm>>()
const slideDone = ref(false)
const actionDone = ref(false)
const saveAction = () => new Promise<void>(resolve => setTimeout(resolve, 700))
const picked = ref('')
const query = ref('')
const email = ref('')
const dialog = ref(false)
const sheet = ref(false)
const open = ref<string[]>([])
const date = ref('2026-12-10')
const alternate = ref(false)
const sweeping = ref(false)
const options = (...labels: string[]) => labels.map(label => ({ value: label, label }))
const tabOptions = options(t('日', 'Day'), t('周', 'Week'), t('月', 'Month'))
const searchLayers = [
  { value: 'components', label: t('组件', 'Components'), icon: Box, items: [
    { value: 'button', label: t('玻璃按钮', 'Glass button') }, { value: 'card', label: t('玻璃卡片', 'Glass card') },
    { value: 'selection', label: t('分段切换', 'Segmented tabs') },
  ] },
  { value: 'guide', label: t('指南', 'Guide'), icon: BookOpen, items: [
    { value: 'material', label: t('玻璃材质', 'Glass materials') }, { value: 'start', label: t('快速开始', 'Getting started') },
  ] },
]
const sections = [
  { value: 'motion', title: t('动态折射', 'Dynamic refraction'), content: t('玻璃边缘会折弯光线。', 'Glass edges bend light.') },
  { value: 'style', title: t('自定义样式', 'Custom styles'), content: t('用 CSS 变量调整颜色。', 'Set colors with CSS variables.') },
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
  <div class="demo-content">
    <template v-if="slug === 'button'">
      <GlassButton @click="saved = !saved">
        <Sparkles :size="17" aria-hidden="true" />{{ saved ? t('已点亮', 'Lit up') : t('点亮灵感', 'Spark an idea') }}<ArrowUpRight v-if="!saved" :size="15" aria-hidden="true" />
      </GlassButton>
    </template>
    <TabBarExample v-else-if="slug === 'tab-bar'" hide-controls />
    <div v-else-if="slug === 'tabs'" class="demo-stack demo-segments">
      <GlassTabs v-model="tabs" :options="tabOptions" :label="t('时间范围', 'Time range')" />
      <span class="demo-state" aria-live="polite">{{ t('当前视图 ·', 'Current view ·') }} {{ tabs }}</span>
    </div>
    <template v-else-if="slug === 'switch'">
      <div class="demo-switch">
        <AudioLines :size="20" aria-hidden="true" :class="{ 'switch-lit': enabled }" />
        <GlassSwitch v-model="enabled" :label="t('环境光', 'Ambient light')" />
      </div>
    </template>
    <CardExample v-else-if="slug === 'card'" compact />
    <CarouselExample v-else-if="slug === 'carousel'" />
    <GlassSlider v-else-if="slug === 'slider'" v-model="amount" :label="t('折射强度', 'Refraction')" />
    <div v-else-if="slug === 'slide-to-confirm'" class="demo-stack demo-full max-w-xs">
      <GlassSlideToConfirm ref="slide" :label="t('滑动解锁', 'Slide to unlock')" :success-label="t('已确认', 'Confirmed')" @confirm="slideDone = true" />
      <button v-if="slideDone" class="demo-reset" type="button" @click="slide?.reset(); slideDone = false">{{ t('还原演示', 'Reset demo') }}</button>
    </div>
    <div v-else-if="slug === 'action-button'" class="demo-stack">
      <GlassActionButton ref="action" :label="t('提交更改', 'Submit changes')" :pending-label="t('正在提交', 'Submitting')" :success-label="t('已完成', 'Done')" :action="saveAction" @success="actionDone = true" />
      <button v-if="actionDone" class="demo-reset" type="button" @click="action?.reset(); actionDone = false">{{ t('还原演示', 'Reset demo') }}</button>
    </div>
    <BadgeExample v-else-if="slug === 'badge'" />
    <GlassThinkingOrbs v-else-if="slug === 'thinking-orbs'" :size="44" :label="t('正在思考…', 'Thinking…')" />
    <SwipeListPreview v-else-if="slug === 'swipe-list'" />
    <GlassCheckbox v-else-if="slug === 'checkbox'" v-model="checked" :label="t('记住此设备', 'Remember this device')" />
    <GlassRadioGroup v-else-if="slug === 'radio'" v-model="repeat" orientation="horizontal" :label="t('循环播放', 'Repeat')"
      :options="[{ value: 'off', label: t('关闭', 'Off') }, { value: 'all', label: t('列表', 'All') }]" />
    <GlassSelect v-else-if="slug === 'select'" v-model="selected" :options="options(t('夜色', 'Night'), t('日光', 'Daylight'), t('跟随系统', 'System'))" :label="t('显示主题', 'Display theme')" />
    <div v-else-if="slug === 'button-group'" class="demo-stack">
      <GlassButtonGroup :options="options(t('撤销', 'Undo'), t('重做', 'Redo'), t('复制', 'Copy'))" :label="t('编辑工具栏', 'Edit toolbar')" @select="picked = $event" />
      <span v-if="picked" class="demo-state" aria-live="polite">{{ t('已选择', 'Selected') }} {{ picked }}</span>
    </div>
    <div v-else-if="slug === 'dropdown-menu'" class="demo-stack">
      <GlassDropdownMenu :items="options(t('分享链接', 'Share link'), t('添加收藏', 'Add to favorites'), t('创建副本', 'Duplicate'))" :label="t('更多操作', 'More actions')" @select="picked = $event" />
      <span v-if="picked" class="demo-state" aria-live="polite">{{ t('已选择', 'Selected') }} {{ picked }}</span>
    </div>
    <GlassPopover v-else-if="slug === 'popover'" :label="t('材质说明', 'About the material')" :trigger="t('查看材质', 'View material')">
      <div class="demo-popover"><strong>{{ t('透明玻璃', 'Clear glass') }}</strong><p>{{ t('微微磨砂，保留背景的层次。', 'A light frost keeps background details visible.') }}</p></div>
    </GlassPopover>
    <div v-else-if="slug === 'menu'" class="demo-stack">
      <GlassMenu>
        <GlassMenuTrigger :aria-label="t('更多操作', 'More actions')" class="w-12 px-0"><Ellipsis aria-hidden="true" /></GlassMenuTrigger>
        <GlassMenuContent align="center">
          <GlassMenuItem @select="picked = t('保存到资料库', 'Save to library')">{{ t('保存到资料库', 'Save to library') }}</GlassMenuItem>
          <GlassMenuItem @select="picked = t('分享', 'Share')">{{ t('分享', 'Share') }}</GlassMenuItem>
          <GlassMenuSeparator />
          <GlassMenuItem destructive @select="picked = t('删除', 'Delete')">{{ t('删除', 'Delete') }}</GlassMenuItem>
        </GlassMenuContent>
      </GlassMenu>
      <span v-if="picked" class="demo-state" aria-live="polite">{{ t('已选择', 'Selected') }} {{ picked }}</span>
    </div>
    <GlassSearch v-else-if="slug === 'search'" v-model="query" :layers="searchLayers" :empty="t('没有找到匹配项', 'No matches found')" :label="t('搜索组件', 'Search components')" :placeholder="t('试试输入「玻璃」', 'Try “glass”')" />
    <GlassInput v-else-if="slug === 'input'" v-model="email" :label="t('电子邮箱', 'Email')" placeholder="name@example.com"
      type="email" :clear-label="t('清空', 'Clear')" :error="email && !email.includes('@') ? t('请包含 @ 符号', 'Include an @ symbol') : ''" />
    <template v-else-if="slug === 'sheet'">
      <GlassButton @click="sheet = true">{{ t('打开抽屉', 'Open sheet') }}</GlassButton>
      <GlassSheet v-model="sheet" :title="t('底部抽屉', 'Sheet')" :close-label="t('关闭', 'Close')" :handle-label="t('调整高度', 'Resize sheet')"
        :snap-points="[0.32, 0.6, 0.9]">
        <p>{{ t('向上拖动把手展开，向下快速滑动关闭。', 'Drag the handle up to expand or flick down to close.') }}</p>
        <RouterLink class="text-link" :to="sitePath('/components/sheet')" @click="sheet = false">{{ t('体验音乐播放器', 'Try the music player') }}</RouterLink>
      </GlassSheet>
    </template>
    <template v-else-if="slug === 'dialog'">
      <GlassButton @click="dialog = true">{{ t('打开对话框', 'Open dialog') }}</GlassButton>
      <GlassDialog v-model="dialog" :title="t('保存更改', 'Save changes')" :description="t('你的更改将保存在当前设备。', 'Your changes will be saved on this device.')" :cancel-label="t('取消', 'Cancel')" :confirm-label="t('完成', 'Done')" />
    </template>
    <GlassAccordion v-else-if="slug === 'accordion'" v-model="open" :items="sections"
      :labels="{ previous: t('上一项', 'Previous item'), next: t('下一项', 'Next item'), close: t('关闭回答', 'Close answer') }" />
    <GlassButton v-else-if="slug === 'toast'" @click="toast.success(t('已保存', 'Saved'), { description: t('你的更改已同步。', 'Your changes are synced.') })">{{ t('显示提示', 'Show toast') }}</GlassButton>
    <GlassDateReel v-else-if="slug === 'date-reel'" v-model="date" mode="date" :locale="t('zh-CN', 'en-US')" :label="t('到访日期', 'Visit date')" :start-year="2020" :end-year="2040" />
    <div v-else-if="slug === 'sweep'" class="demo-stack">
      <GlassButton :disabled="sweeping" @click="sweep">{{ t('切换场景', 'Switch scene') }}</GlassButton>
      <span class="demo-state" aria-live="polite">{{ alternate ? t('场景二 · 黎明', 'Scene 2 · Dawn') : t('场景一 · 夜色', 'Scene 1 · Night') }}</span>
    </div>
  </div>
</template>
