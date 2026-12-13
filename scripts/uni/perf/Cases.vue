<script setup>
import { ref } from 'vue'
import { MapPin } from 'lucide-vue-next'
import {
  GlassAccordion, GlassActionButton, GlassBadge, GlassButton, GlassButtonGroup, GlassButtonGroupItem,
  GlassCard, GlassCarousel, GlassCheckbox, GlassCounter, GlassDateReel, GlassDialog, GlassDropdownMenu,
  GlassInput, GlassMenu, GlassMenuTrigger, GlassMenuContent, GlassMenuItem, GlassPopover, GlassSearch,
  GlassSelect, GlassSlider, GlassSlideToConfirm, GlassSwipeList, GlassSwitch, GlassTabs, GlassToaster, createToaster,
} from '../components'

const { name } = defineProps({ name: String })
const opts = ['路线','行囊','计划'].map((label, i) => ({label, value: String(i), id: String(i), title:label}))
const selected = ref('0'), checked = ref(false), open = ref(false), value = ref(25), date = ref('2026-12-13')
const text = ref(''), page = ref(1), expanded = ref([])
const toaster = createToaster()
function toggle() {
  checked.value = !checked.value
  value.value += 20
}
function link() {
  if (name === 'Linked') toggle()
}
</script>

<template>
  <main id="sample" :data-case="name" :data-state="JSON.stringify([selected,checked,open,value,date,text,page,expanded])">
    <small>{{name}} · 测试中</small>
    <div v-if="name==='Board'" data-glass-plane class="grid sample-pair gap-4 p-4" style="background: linear-gradient(145deg,#ec9676,#48c5d8)">
      <GlassCard v-for="i in 6" :key="i" class="sample-card" @click="toggle">路线 {{i}}</GlassCard>
    </div>
    <div v-if="name==='Grid'" class="grid sample-pair sample-spacing">
      <template v-for="i in 4" :key="i">
        <GlassSwitch v-model="checked" :label="'开关 '+i"/>
        <GlassCheckbox v-model="checked" :label="'选项 '+i"/>
      </template>
    </div>
    <GlassTabs v-if="['Tabs','Together','Linked','Panels'].includes(name)" v-model="selected" :options="opts" @update:model-value="link" />
    <GlassSwitch v-if="['Switch','Together','Linked'].includes(name)" v-model="checked" label="通知" />
    <GlassSlider v-if="['Slider','Together','Linked'].includes(name)" v-model="value" label="音量" />
    <GlassCheckbox v-if="['Checkbox','Together','Linked'].includes(name)" v-model="checked" label="确认" />
    <GlassButton v-if="['Button','Together','Linked'].includes(name)" @click="toggle">{{checked?'完成':'打开'}}</GlassButton>
    <GlassCard v-if="['Card','Together','Linked'].includes(name)" class="sample-card" @click="toggle">{{value}} 公里</GlassCard>
    <GlassBadge v-if="['Badge','Together','Linked'].includes(name)" :text="checked?'新的滚动消息':'正在播放音乐'" />
    <button v-if="name==='Badge'" @click="toggle">更换消息</button>
    <template v-if="name==='Panels'">
      <section v-for="o in opts" :key="o.id" role="tabpanel" :inert="selected===o.value?null:true" :aria-hidden="selected!==o.value">
        <GlassBadge :text="o.label+' · 滚动消息'" />
        <GlassSwitch v-model="checked" :label="o.label" />
      </section>
    </template>
    <GlassAccordion v-if="name==='Accordion'" v-model="expanded" :items="[{value:'1',title:'更多',content:'路线说明'}]" variant="tiles" />
    <GlassActionButton v-if="name==='ActionButton'" label="确认" :action="async()=>toggle()" success-label="完成" />
    <GlassButtonGroup v-if="name==='ButtonGroup'" label="数量">
      <GlassButtonGroupItem @click="toggle">增加</GlassButtonGroupItem><span>{{value}}</span>
      <GlassButtonGroupItem @click="value--">减少</GlassButtonGroupItem>
    </GlassButtonGroup>
    <GlassCarousel v-if="name==='Carousel'" v-model="page" :items="opts" label="路线" slide-size="100%" :fade="false">
      <template #default="{item}"><div class="sample-image">{{item.label}}</div></template>
    </GlassCarousel>
    <template v-if="name==='Counter'"><GlassCounter :value="value" follow /><button @click="toggle">增加</button></template>
    <GlassDateReel v-if="name==='DateReel'" v-model="date" label="日期" mode="date" locale="zh-CN" :intro="false" />
    <template v-if="name==='Dialog'"><button @click="open=true">打开</button><GlassDialog v-model="open" title="提示" description="已保存" confirm-label="确认" /></template>
    <GlassDropdownMenu v-if="name==='DropdownMenu'" label="操作" :items="opts" />
    <GlassInput v-if="name==='Input'" v-model="text" label="行李" />
    <GlassMenu v-if="name==='Menu'">
      <GlassMenuTrigger>更多</GlassMenuTrigger>
      <GlassMenuContent><GlassMenuItem @select="toggle">保存</GlassMenuItem></GlassMenuContent>
    </GlassMenu>
    <GlassPopover v-if="name==='Popover'" v-model="open" label="路线" trigger="查看"><p>日程</p></GlassPopover>
    <GlassSearch v-if="name==='Search'" label="搜索" :layers="[{value:'places',label:'景点',items:opts,icon:MapPin}]" />
    <GlassSelect v-if="name==='Select'" v-model="selected" label="目的地" :options="opts" />
    <GlassSlideToConfirm v-if="name==='SlideToConfirm'" label="确认" :on-confirm="toggle" />
    <GlassSwipeList v-if="name==='SwipeList'" :items="opts" :actions="[{id:'go',label:'保存',color:'#64dbc4'}]" open-label="展开" close-label="收起" />
    <template v-if="name==='Toaster'"><button @click="toaster.success('保存成功')">通知</button><GlassToaster :toaster="toaster" side="bottom" title="通知" /></template>
  </main>
</template>

<style>
#sample .sample-pair {grid-template-columns:repeat(2,minmax(0,1fr))}
#sample .sample-spacing {gap:1.5rem}
#sample .sample-card {padding:1.5rem}
#sample .sample-image {height:8rem;background-color:#ccfbf1}
#sample {min-height:100vh; padding:90px 32px; display:flex; flex-direction:column; align-items:center; gap:26px; background:linear-gradient(135deg,#ceede6,#ffeed7)}
#sample > button {min-height:44px; min-width:86px}
#sample > [role=tabpanel] {display:grid; gap:22px}
#sample > section[inert] {position:absolute;top:180px; opacity:0;pointer-events:none}
#sample > .glass-swipe-list {width:100%}
</style>
