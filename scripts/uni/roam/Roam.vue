<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { Backpack, Map, CalendarDays, Compass, Ellipsis, MapPin, Plus, Minus, Check, Info, RotateCcw } from 'lucide-vue-next'
import {
  GlassAccordion, GlassActionButton, GlassBadge, GlassButton, GlassButtonGroup, GlassButtonGroupItem,
  GlassCard, GlassCarousel, GlassCheckbox, GlassCounter, GlassDateReel, GlassDialog, GlassDropdownMenu,
  GlassInput, GlassMenu, GlassMenuTrigger, GlassMenuContent, GlassMenuItem, GlassMenuCheckboxItem,
  GlassMenuRadioGroup, GlassMenuRadioItem, GlassMenuGroup, GlassMenuLabel, GlassMenuShortcut,
  GlassMenuSeparator, GlassMenuSub, GlassMenuSubTrigger, GlassMenuSubContent, GlassPopover,
  GlassSearch, GlassSelect, GlassSlider, GlassSlideToConfirm, GlassSwipeList, GlassSwitch, GlassTabs,
  GlassToaster, createToaster,
} from '../components'
import Scene from './Scene.vue'

const places = [
  { id: 'lake', label: '泸沽湖', en: 'LUGU LAKE', sky: '#88d8df,#fff1c3 64%', far: '#76b4b3', mid: '#398989', water: '#47bdc4', near: '#12545b', stops: ['大落水码头','里格半岛','草海栈道'], region: '滇川交界', km: 68 },
  { id: 'dali', label: '大理', en: 'DALI', sky: '#f4b49e,#ffe6a5 60%', far: '#dc998a', mid: '#ae6770', water: '#f4b58e', near: '#683e53', stops: ['龙龛码头','喜洲古镇','双廊古镇'], region: '云南', km: 56 },
  { id: 'k', label: '喀纳斯', en: 'KANAS', sky: '#9fb7ec,#ffebe1 60%', far: '#97a2d6', mid: '#666db3', water: '#94b5ed', near: '#303872', stops: ['神仙湾','月亮湾','卧龙湾'], region: '新疆', km: 12 },
]
const tabs = [{value:'route',label:'路线'}, {value:'pack',label:'行囊'}, {value:'plan',label:'计划'}]
const icons = {route:Map, pack:Backpack, plan:CalendarDays}
const methods = [{value:'car',label:'自驾'}, {value:'bike',label:'骑行'}, {value:'bus',label:'公共交通'}]
const storageKey = 'roam-trip-v1'
const testing = import.meta.env.MODE === 'test'
const now = new Date()
const today = new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
const defaults = () => ({
  page:1, done:[], date:today, people:2, budget:800, mode:'car', showTime:true,
  insurance:false, order:'forward', packed:false,
  bag:['身份证','充电宝','防晒霜','防风外套'].map((name,i)=>({name,checked:i===0})),
})
const trip = reactive(defaults())
if (!testing) {
  try { Object.assign(trip, JSON.parse(localStorage.getItem(storageKey) || '{}')) } catch {}
}
if (!trip.date) trip.date = today
if (!places[trip.page - 1]) trip.page = 1
const tab = ref('route'), draft = ref(''), pop = ref(false), about = ref(false), reset = ref(false)
// Older Android WebViews serialize false as inert="false", which still matches [inert].
const nativeInert = 'inert' in HTMLElement.prototype
const expanded = ref([])
const toaster = createToaster()
const place = computed(()=>places[trip.page - 1] || places[0])
const packed = computed(()=>trip.bag.filter(item=>item.checked).length)
// Each row represents a time slot. Keep its glass mounted when its place changes.
const openStop = ref(null)
watch(() => [trip.page, trip.order], () => { openStop.value = null })
const stops = computed(()=>{
  const list = [...place.value.stops]
  if (trip.order === 'reverse') list.reverse()
  return list.map((name,i)=>({id:i,title:name,description:trip.showTime?['09:00 · 上午','13:00 · 午后','17:00 · 傍晚'][i]:''}))
})
const results = places.flatMap((p,i)=>[p.label,...p.stops].map(label=>({value:String(i)+'-'+label,label,description:p.region+' · '+p.label,icon:MapPin})))
const layers = [{value:'places',label:'景点',items:results,icon:MapPin}]
function find(item) {
  trip.page = Number(item.value.split('-')[0]) + 1
  toaster.success('已定位至' + place.value.label, { description:item.label })
}
function visit(action,item) {
  const idx=trip.done.indexOf(item.title)
  if(idx===-1) trip.done.push(item.title)
  else trip.done.splice(idx,1)
  toaster.success(idx===-1?'已打卡':'已取消打卡',{description:item.title})
}
function add() {
  const name=draft.value.trim()
  if (!name) return
  if (trip.bag.some(i=>i.name===name)) return toaster.error('清单里已有这件物品')
  trip.bag.push({name,checked:false})
  draft.value=''
}
function batch(value) {
  if(value==='remove') trip.bag=trip.bag.filter(i=>!i.checked)
  else trip.bag.forEach(i=>i.checked=value==='all')
}
function finish() {
  trip.packed = true
  toaster.success('行囊已确认',{description:packed.value+' 件物品已装好'})
}
watch(()=>trip.bag,()=>{trip.packed=false},{deep:true})
function save() {
  if (testing) return
  localStorage.setItem(storageKey,JSON.stringify(trip))
}
async function savePlan() {
  save()
  await new Promise(resolve=>setTimeout(resolve,420))
}
watch(trip,()=>{try {save()} catch {toaster.error('设备无法保存行程')}},{deep:true})
function restore(){
  Object.assign(trip, defaults())
  draft.value=''
  reset.value=false
  tab.value='route'
}
const tips = [
  {value:'travel',title:'出发前要准备什么？',content:'核实景点开放情况和当地天气，下载离线地图，提前确认返程交通。路线和里程仅供体验。'},
  {value:'store',title:'我的行程保存在哪里？',content:'行程和清单只保存在当前设备。切换目的地时，打卡记录会保留，行囊和预算由三条路线共用。'},
]
</script>

<template>
  <main id="roam">
    <header>
      <div class="brand"><Compass :size="27" /> 漫游 <small>{{testing?'测试中':'ROAM'}}</small></div>
      <GlassTabs v-model="tab" label="旅行工具" :options="tabs" size="lg">
        <template #icon="{option}"><component :is="icons[option.value]" :size="16" /></template>
      </GlassTabs>
      <GlassMenu>
        <GlassMenuTrigger aria-label="更多选项" class="roam-icon-button px-0"><Ellipsis /></GlassMenuTrigger>
        <GlassMenuContent align="end" class="roam-menu">
          <GlassMenuGroup>
            <GlassMenuLabel>路线显示</GlassMenuLabel>
            <GlassMenuCheckboxItem v-model:checked="trip.showTime" value="time">显示时间</GlassMenuCheckboxItem>
          </GlassMenuGroup>
          <GlassMenuSub>
            <GlassMenuSubTrigger>游览顺序</GlassMenuSubTrigger>
            <GlassMenuSubContent>
              <GlassMenuRadioGroup v-model:value="trip.order">
                <GlassMenuRadioItem value="forward">正向</GlassMenuRadioItem>
                <GlassMenuRadioItem value="reverse">反向</GlassMenuRadioItem>
              </GlassMenuRadioGroup>
            </GlassMenuSubContent>
          </GlassMenuSub>
          <GlassMenuSeparator />
          <GlassMenuItem @select="about=true"><Info/>关于漫游</GlassMenuItem>
          <GlassMenuItem destructive @select="reset=true"><RotateCcw/>重置行程<GlassMenuShortcut>↺</GlassMenuShortcut></GlassMenuItem>
        </GlassMenuContent>
      </GlassMenu>
    </header>
    <div class="workspace">
      <aside>
        <GlassCarousel v-model="trip.page" label="目的地" :items="places" slide-size="100%" :fade="false"
          :labels="{previous:'上一站',next:'下一站',pages:'切换目的地',page:'目的地'}">
          <template #default="{item}"><Scene :place="item" /></template>
        </GlassCarousel>
        <GlassCard class="ticket" :tint=".6">
          <div><small>出发日期</small><b>{{trip.date || '待定'}}</b></div>
          <div><small>同行人数</small><b>{{trip.people}} 人</b></div>
          <div><small>总预算</small><b>¥<GlassCounter :value="trip.budget*trip.people" follow /></b></div>
        </GlassCard>
      </aside>
      <!-- Preserve measured canvas sizes across tab changes. Only the active panel
           participates in page height, focus and pointer handling. -->
      <div class="panels" :class="{ 'no-inert': !nativeInert }">
      <section :inert="tab==='route' ? null : true" data-glass-panel data-page="route">
        <div class="panel" data-glass-plane>
        <div class="line">
          <h2>{{place.label}} · 一日路线</h2>
          <GlassBadge :text="place.region+' · '+place.km+' km'" class="roam-badge" />
        </div>
        <div class="searchbox">
          <GlassSearch label="查找目的地" placeholder="搜索目的地或景点" :layers="layers" :on-action="find" empty="没找到这处景点" />
        </div>
        <div class="line note"><span>左滑景点打卡</span><span>{{stops.filter(s=>trip.done.includes(s.title)).length}} / {{stops.length}} 已到访</span></div>
        <GlassSwipeList v-model:open-item="openStop" :items="stops" :actions="[{id:'visit',label:'切换打卡',color:'#64dbc4',radius:20}]" :gap="10" :radius="22"
          :tint=".44" open-label="展开操作" close-label="收起操作" aria-label="景点" @action="visit">
          <template #leading="{item}"><span class="pin" :class="{visited:trip.done.includes(item.title)}"><Check v-if="trip.done.includes(item.title)" :size="18"/><MapPin v-else :size="17"/></span></template>
        </GlassSwipeList>
        <div class="line">
          <GlassPopover v-model="pop" label="出行方式" :trigger="methods.find(m=>m.value===trip.mode).label">
            <div class="grid gap-2 p-2">
              <GlassButton v-for="m in methods" :key="m.value" size="sm" @click="trip.mode=m.value;pop=false">{{m.label}}</GlassButton>
            </div>
          </GlassPopover>
          <GlassButton class="cta" material="tinted" @click="tab='plan'">安排出发</GlassButton>
        </div>
        </div>
      </section>
      <section :inert="tab==='pack' ? null : true" data-glass-panel data-page="pack">
        <div class="panel" data-glass-plane>
        <div class="line"><h2>行李清单</h2>
          <GlassDropdownMenu label="批量操作" :items="[{value:'all',label:'全部装好'},{value:'none',label:'全部取消'},{value:'remove',label:'移除已装物品',destructive:true}]" @select="batch"/>
        </div>
        <form class="line" @submit.prevent="add">
          <GlassInput class="flex-1 min-w-0" label="添加物品" v-model="draft" placeholder="例如，相机" clear-label="清空" />
          <GlassButton type="submit" aria-label="添加" class="cta roam-icon-button px-0" material="tinted" :disabled="!draft.trim()"><Plus/></GlassButton>
        </form>
        <div class="line note"><span>{{trip.packed?'行囊已确认':'已装物品'}}</span><span>{{packed}} / {{trip.bag.length}}</span></div>
        <div class="packing">
          <div class="line" v-for="(item,i) in trip.bag" :key="item.name">
            <GlassCheckbox v-model="item.checked" :label="item.name"/>
            <button type="button" class="remove" :aria-label="'移除'+item.name" @click="trip.bag.splice(i,1)"><Minus :size="16"/></button>
          </div>
          <div v-if="!trip.bag.length" class="note">在上方添加第一件物品</div>
        </div>
        <GlassSlideToConfirm :label="packed?'滑动确认行囊':'请先勾选已装物品'" :disabled="!packed"
          :hint="tab==='pack'" :shimmer="tab==='pack'" :on-confirm="finish" success-label="已确认" :reset-after="1800" />
        </div>
      </section>
      <section :inert="tab==='plan' ? null : true" data-glass-panel data-page="plan">
        <div class="panel" data-glass-plane>
        <div class="line"><h2>出发计划</h2>
          <GlassButtonGroup label="同行人数">
            <GlassButtonGroupItem aria-label="减少人数" :disabled="trip.people<=1" @click="trip.people--"><Minus/></GlassButtonGroupItem>
            <span class="people">{{trip.people}} 人</span>
            <GlassButtonGroupItem aria-label="增加人数" :disabled="trip.people>=12" @click="trip.people++"><Plus/></GlassButtonGroupItem>
          </GlassButtonGroup>
        </div>
        <div class="calendar"><GlassDateReel v-model="trip.date" label="出发日期" mode="date" locale="zh-CN" :intro="false" /></div>
        <GlassSelect v-model="trip.mode" label="出行方式" :options="methods" />
        <GlassSlider label="人均预算（元）" v-model="trip.budget" :min="100" :max="3000" :step="100" roll-value />
        <GlassSwitch v-model="trip.insurance" label="已购买旅行保险" />
        <GlassActionButton label="保存计划" :action="savePlan" pending-label="保存中" success-label="已保存" :reset-after="1600"
          :sweep="{from:'center',change:()=>{tab='route'}}"/>
        <GlassAccordion v-model="expanded" :items="tips" variant="tiles" />
        </div>
      </section>
      </div>
    </div>
    <GlassDialog v-model="about" title="关于漫游" description="一个离线旅行计划本，用 LiquidGlass 和 uni-app 构建。滑动封面切换目的地，左滑景点记录到访，行囊和计划随时可改。" confirm-label="知道了" />
    <GlassDialog v-model="reset" title="重置本机行程？" description="打卡、行囊和出发计划都会恢复为初始值。">
      <template #actions><div class="line"><GlassButton @click="reset=false">取消</GlassButton><GlassButton @click="restore">确定重置</GlassButton></div></template>
    </GlassDialog>
    <GlassToaster :toaster="toaster" side="bottom" title="行程通知" :labels="{less:'收起',clear:'清空'}" />
  </main>
</template>

<style>
.roam-icon-button {width:2.75rem}
.roam-menu {min-width:12rem}
.roam-badge {width:6rem;background-color:#0f766e}
@layer base {
  *,::before,::after { box-sizing:border-box; border:0 solid }
  button,input { font:inherit; color:inherit; background:transparent; padding:0 }
  h2,p { margin:0 }
  svg { display:block }
}
body { background:#f5f7f4; }
#roam { min-height:100vh; color:#162f34; background:radial-gradient(ellipse at 5% 30%,#c9eee9,transparent 55%),radial-gradient(ellipse at 95% 75%,#ffedd5,transparent 52%),#f5f7f4; font:15px/1.45 system-ui,sans-serif; padding:0 24px 42px }
#roam header,.workspace { max-width:1080px; margin:auto; display:grid; gap:24px; align-items:center }
#roam header { grid-template-columns:1fr auto 1fr; padding:30px 0 }
#roam header > :last-child { justify-self:end }
.brand,.line,.pin { display:flex; align-items:center; gap:10px }
.brand { font-size:22px; font-weight:740; letter-spacing:2px; color:#095952 }
.brand small {font-size:10px;letter-spacing:3px}
.workspace { grid-template-columns:1.12fr 1fr;align-items:start;gap:30px }
.workspace aside,.panel {min-width:0}
.panels {position:relative;min-width:0}
.panels > section {will-change:opacity}
.panels > section[inert] {position:absolute;inset:0 0 auto;opacity:0;pointer-events:none}
.panels.no-inert > section[inert] {visibility:hidden}
#roam {overflow:clip}
#roam .glass-carousel-controls {position:absolute; bottom:14px;left:0;right:0;pointer-events:none;padding:0}
#roam .glass-carousel-control-shell {pointer-events:auto}
#roam .glass-carousel-arrow {margin-inline:12px}
#roam .glass-carousel-face {border-radius:28px}
.ticket { display:flex;justify-content:space-around; padding:21px 4px; margin: -8px 15px 0; text-align:center; --glass-card-shadow:0 10px 30px #18423c0e }
.ticket small,.note { color:#506b6b; font-size:13px }
.ticket b {display:block; margin-top:5px; font-size:17px; font-variant-numeric:tabular-nums}
.panel {display:flex; flex-direction:column; gap:19px; background:#ffffffa8; border-radius:30px; border:1px solid #fff; padding:24px;box-shadow:0 14px 44px #193e4708}
.line {justify-content:space-between}
#roam h2 {font-size:23px; font-weight:700;letter-spacing:1px}
#roam .cta {background:#095e54;color:white}
.pin {width:35px;height:35px;justify-content:center;border-radius:14px;color:#13675f;background:#d9f1e8}
.visited {color:white;background:#187c6c}
.searchbox {position:relative;z-index:5}
.searchbox > *,#roam .panel .w-64,#roam .panel .max-w-md {width:100%;max-width:100%}
.calendar {display:grid;place-items:center;background:#e4f0ee80;border-radius:22px}
#roam form {align-items:flex-end}
.packing {display:grid;gap:10px;overflow-wrap:anywhere}
.remove {color:#657675;background:#e6eeed;border-radius:50%;padding:8px}
.people {font-size:14px;font-weight:600;min-width:36px;text-align:center}
@media(max-width:760px) {
  #roam {padding:0 14px 48px}
  #roam header {padding:20px 2px 16px;grid-template-columns:1fr auto;gap:15px}
  #roam header > :nth-child(2) {grid-row:2;grid-column:1/-1;justify-self:center}
  .workspace {grid-template-columns:100%; gap:20px}
  .panel {padding:18px;gap:16px}
  #roam h2 {font-size:18px}
  .ticket {margin-inline:5px;padding:15px 0}
  .ticket b {font-size:14px}
  #roam .glass-carousel {--carousel-arrow:36px}
  #roam .glass-carousel-arrow {margin-inline:5px}
}
</style>
