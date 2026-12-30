<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowDown, ArrowRight, ChevronDown, GalleryHorizontal, Monitor, Search, SlidersHorizontal } from 'lucide-vue-next'
import { catalog } from './catalog'
import { locale, t, sitePath } from './locale'
import { perfReport } from './perf-report'
import type { PerfPage, PerfPixel } from './perf-types'

const pages: PerfPage[] = perfReport.pages
const measured = pages.filter(page => page.ok && page.gapP95 !== null)
const longestGap = Math.max(25, ...measured.map(page => page.gapP95 ?? 0))
const barMax = Math.ceil(longestGap / 10) * 10
const filter = ref<'all' | 'longer'>('all')
const resultsSection = ref<HTMLElement>()
const sorted = [...pages].sort((a, b) => (b.gapP95 ?? -1) - (a.gapP95 ?? -1))
const shown = computed(() => filter.value === 'all' ? sorted : sorted.filter(page => (page.gapP95 ?? 0) > 25))
const when = computed(() => perfReport.generatedAt
  ? new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium' }).format(new Date(perfReport.generatedAt))
  : '')
const [, viewport] = perfReport.profile.match(/(\d+\s*[×x]\s*\d+)/) ?? []
const [, slowdown] = perfReport.profile.match(/CPU\s*[×x]\s*(\d+)/i) ?? []
const [platform, processor] = perfReport.host.split(' · ')
const machine = computed(() => platform.startsWith('win32') ? t('Windows 台式测试环境', 'Windows desktop')
  : platform.startsWith('darwin') ? t('Mac 测试环境', 'Mac test machine') : t('电脑测试环境', 'Desktop test machine'))
const processorName = processor?.replace(/\((?:R|TM)\)/g, '')

const highlights = [
  { slug: 'slider', icon: SlidersHorizontal, label: ['拖动滑杆', 'Drag the slider'], color: 'iris' },
  { slug: 'search', icon: Search, label: ['输入搜索词', 'Type a search'], color: 'mint' },
  { slug: 'carousel', icon: GalleryHorizontal, label: ['滑动轮播', 'Swipe the carousel'], color: 'amber' },
] as const
const featured = highlights.flatMap(highlight => {
  const page = measured.find(page => page.slug === highlight.slug)
  return page ? [{ ...highlight, page }] : []
})

function nameOf(slug: string) {
  if (slug === 'home') return t('首页', 'Home')
  if (slug === 'components') return t('组件目录', 'Component catalog')
  const entry = catalog.find(item => item.slug === slug)
  return entry ? t(entry.name, entry.englishName) : slug
}
function count(value: number | null) {
  return value === null ? '—' : new Intl.NumberFormat(locale.value, { maximumFractionDigits: 1 }).format(value)
}
function changedFrames(page: PerfPixel) {
  return page.restBad + page.motionBad
}
function showResults() {
  resultsSection.value?.focus({ preventScroll: true })
  resultsSection.value?.scrollIntoView()
}
</script>

<template>
  <article class="page-wrap perf-page">
    <header class="perf-hero">
      <div class="perf-intro">
        <h1>{{ t('交互测试', 'Interaction tests') }}</h1>
        <p>{{ t('拖动滑杆、打开菜单、滑动轮播，看看 LiquidGlass-Vue 在这些操作中的画面表现。', 'See how LiquidGlass-Vue responds as you drag a slider, open a menu, or swipe a carousel.') }}</p>
        <button v-if="measured.length" type="button" class="perf-jump" @click="showResults">
          {{ t('查看测试结果', 'See the results') }} <ArrowDown :size="17" aria-hidden="true" />
        </button>
      </div>

      <aside class="perf-device" :aria-label="t('测试环境', 'Test setup')">
        <div class="perf-device-icon"><Monitor :size="23" aria-hidden="true" /></div>
        <h2>{{ t('在哪测的？', 'Where was it tested?') }}</h2>
        <p class="perf-machine">{{ machine }}</p>
        <p v-if="processorName" class="perf-chip">{{ processorName }}</p>
        <p class="perf-device-note">
          <template v-if="viewport && slowdown">{{ t(`在电脑浏览器里模拟 ${viewport} 的手机屏幕和触控，把处理器速度降到约 ${slowdown} 分之一。显卡以原速运行。`, `A desktop browser emulated a ${viewport} touch screen and ran the CPU at about 1/${slowdown} speed. The GPU ran at full speed.`) }}</template>
          <template v-else>{{ t('在电脑浏览器中模拟手机屏幕和触控。', 'A desktop browser emulated a phone screen and touch input.') }}</template>
        </p>
        <p class="perf-device-limit">{{ t('手机真机尚未实测。', 'Physical phones are still untested.') }}</p>
      </aside>
    </header>

    <template v-if="measured.length">
      <section v-if="featured.length" class="perf-section" aria-labelledby="highlights-heading">
        <header class="perf-section-heading">
          <div>
            <h2 id="highlights-heading">{{ t('常用操作', 'Everyday interactions') }}</h2>
            <p>{{ t('数字越小，操作时画面通常更新得越快。', 'Smaller numbers mean the screen usually updated sooner during the action.') }}</p>
          </div>
          <p v-if="when" class="perf-date">{{ when }}</p>
        </header>
        <div class="perf-highlights">
          <RouterLink v-for="{ slug, icon, label, color, page } in featured" :key="slug"
            :to="sitePath('/components/' + slug)" class="perf-highlight" :data-color="color">
            <div class="perf-highlight-head">
              <component :is="icon" :size="23" aria-hidden="true" />
              <ArrowRight :size="18" aria-hidden="true" />
            </div>
            <h3>{{ t(label[0], label[1]) }}</h3>
            <p class="perf-big-value">{{ count(page.gapP95) }}<span> ms</span></p>
            <p class="perf-card-copy">{{ t('约 95% 的画面更新间隔在这个时间以内。', 'About 95% of screen updates came within this time.') }}</p>
            <p v-if="page.lateFrames !== null" class="perf-card-count">{{ t(`${count(page.lateFrames)} 次间隔超过 25 ms`, `${count(page.lateFrames)} gaps over 25 ms`) }}</p>
          </RouterLink>
        </div>
      </section>

      <section id="perf-results" ref="resultsSection" class="perf-section" tabindex="-1" aria-labelledby="results-heading">
        <header class="perf-section-heading perf-results-heading">
          <div>
            <h2 id="results-heading">{{ t('全部测试结果', 'All results') }}</h2>
            <p>{{ t('按画面更新间隔从长到短排列。右栏统计每个操作过程中，间隔超过 25 ms 的次数。', 'Sorted by screen update gap, longest first. The last column counts gaps over 25 ms during each action.') }}</p>
          </div>
          <div class="perf-filters" role="group" :aria-label="t('筛选结果', 'Filter results')">
            <button type="button" :aria-pressed="filter === 'all'" @click="filter = 'all'">{{ t('全部', 'All') }}</button>
            <button type="button" :aria-pressed="filter === 'longer'" @click="filter = 'longer'">{{ t('间隔较长', 'Longer gaps') }}</button>
          </div>
        </header>
        <div class="perf-results-panel">
          <table class="perf-results-table">
            <thead>
              <tr>
                <th scope="col">{{ t('测试页面', 'Page') }}</th>
                <th scope="col">{{ t('画面更新间隔', 'Screen update gap') }} <small>{{ t('约 95% 的更新在这个时间以内', 'About 95% of updates came within this time') }}</small></th>
                <th scope="col">{{ t('超过 25 ms', 'Over 25 ms') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="page in shown" :key="page.slug">
                <th scope="row">
                  <RouterLink :to="sitePath(page.path)">{{ nameOf(page.slug) }}</RouterLink>
                  <small v-if="page.verified && page.samples">{{ t(`${page.samples} 次验证的中位数`, `Median of ${page.samples} verified runs`) }}</small>
                </th>
                <td v-if="page.ok && page.gapP95 !== null" class="perf-gap">
                  <span class="perf-track" aria-hidden="true"><span :class="{ 'perf-track-longer': page.gapP95 > 25 }" :style="{ width: (page.gapP95 / barMax * 100) + '%' }"></span></span>
                  <strong>{{ count(page.gapP95) }} <small>ms</small></strong>
                </td>
                <td v-else class="perf-unavailable">{{ t('未测得', 'Unavailable') }}</td>
                <td>{{ count(page.lateFrames) }}</td>
              </tr>
              <tr v-if="!shown.length"><td colspan="3">{{ t('这次没有符合筛选条件的结果。', 'No results match this filter.') }}</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section v-if="perfReport.pixels.length" class="perf-section" aria-labelledby="repeat-heading">
        <header class="perf-section-heading">
          <div>
            <h2 id="repeat-heading">{{ t('两次录制，画面一样吗？', 'Did both recordings look the same?') }}</h2>
            <p>{{ t('在同一版本上把每个示例录制两遍，再逐帧查看画面差异。', 'We recorded each example twice on the same build and checked for visual differences frame by frame.') }}</p>
          </div>
        </header>
        <ul class="perf-repeat">
          <li v-for="page in perfReport.pixels" :key="page.name">
            <strong>{{ nameOf(page.name.split('@')[0]) }}</strong>
            <span :data-changed="changedFrames(page) > 0 || undefined">
              {{ changedFrames(page) ? t(`${count(changedFrames(page))} 帧有差异`, `${count(changedFrames(page))} frame(s) differed`) : t('录制画面一致', 'Recordings matched') }}
            </span>
          </li>
        </ul>
      </section>
    </template>
    <p v-else class="perf-section">{{ t('目前还没有可展示的测试结果。', 'No test results are available yet.') }}</p>

    <details class="perf-method">
      <summary>{{ t('测试怎么做？', 'How were the tests run?') }} <ChevronDown :size="17" aria-hidden="true" /></summary>
      <div>
        <p>{{ t('脚本在浏览器里执行每个示例的操作，再记录画面更新时间。例如，搜索测试会输入 cal，并确认结果中出现 Calendar。', 'A script performs each example’s interaction in the browser and records screen update times. The Search test, for example, types cal and checks that Calendar appears.') }}</p>
        <p>{{ t('在仓库根目录运行下面的命令，就能重新测量 Vue 项目并生成这页的数据。', 'Run this command from the repository root to measure the Vue project again and generate this page’s data.') }}</p>
        <pre><code>npm run perf</code></pre>
      </div>
    </details>
  </article>
</template>

<style scoped>
.perf-page {
  --iris-ink: #5c3eb2;
  --iris-wash: #f0e9ff;
  --mint-ink: #206c5e;
  --mint-wash: #e6f6ef;
  --amber-ink: #8b511f;
  --amber-wash: #fff1dd;
  width: min(1120px, 100% - 72px);
  padding-block: clamp(28px, 6vw, 72px) 88px;
}
:global(.dark .perf-page) {
  --iris-ink: #d0baff;
  --iris-wash: #2e2542;
  --mint-ink: #96e2c9;
  --mint-wash: #18372f;
  --amber-ink: #ffd39b;
  --amber-wash: #3a2c23;
}

.perf-hero {
  position: relative;
  isolation: isolate;
  overflow: clip;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(260px, .58fr);
  gap: clamp(22px, 5vw, 64px);
  align-items: center;
  padding: clamp(30px, 6vw, 72px);
  color: #faf8ff;
  border: 1px solid #48466a;
  border-radius: clamp(20px, 3vw, 34px);
  background: radial-gradient(ellipse at 90% 0%, #4e477f 0%, transparent 62%),
    radial-gradient(ellipse at 15% 110%, #332b6c 0%, transparent 60%), #18172d;
}
.perf-hero::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background-image: linear-gradient(#d8cfff1c 1px, transparent 1px), linear-gradient(90deg, #d8cfff1c 1px, transparent 1px);
  background-size: 44px 44px;
  mask-image: radial-gradient(ellipse at 78% 42%, #000, transparent 78%);
}
.perf-intro h1 { font-size: clamp(43px, 7.3vw, 87px); line-height: 1.05; letter-spacing: -.065em; font-weight: 780; }
.perf-intro > p { max-width: 27em; margin-top: 20px; color: #e1ddf5; font-size: clamp(16px, 2vw, 20px); line-height: 1.62; text-wrap: pretty; }
.perf-jump {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  margin-top: 28px;
  padding: 0 15px;
  border: 0;
  border-radius: 10px;
  background: #f0eaff;
  color: #241944;
  font-size: 14px;
  font-weight: 680;
  cursor: pointer;
}
.perf-jump:hover { background: #fff; }
.perf-jump:focus-visible { outline-color: #e1c9ff; }
.perf-device {
  min-width: 0;
  padding: clamp(19px, 3vw, 29px);
  border: 1px solid #ddddff46;
  border-radius: 22px;
  background: linear-gradient(150deg, #ffffff1e, #9e84ff12);
  box-shadow: inset 0 1px 0 #ffffff26, 0 14px 35px #09071e2b;
}
.perf-device-icon { display: grid; place-items: center; width: 42px; height: 42px; border-radius: 12px; background: #e4d7ff20; color: #e5dcff; }
.perf-device h2 { margin-top: 14px; color: #e2dbee; font-size: 14px; font-weight: 600; }
.perf-machine { margin-top: 5px; font-size: 21px; font-weight: 720; letter-spacing: -.026em; }
.perf-chip { margin-top: 2px; font: 12px/1.5 var(--mono); color: #e2dbee; overflow-wrap: anywhere; }
.perf-device-note { margin-top: 14px; font-size: 13px; line-height: 1.65; color: #efebf9; }
.perf-device-limit { margin-top: 9px; color: #e0d6fb; font-size: 12px; line-height: 1.5; }

.perf-section { margin-top: clamp(42px, 7vw, 80px); scroll-margin-top: 18px; }
.perf-section-heading { display: flex; justify-content: space-between; align-items: end; gap: 14px 22px; margin-bottom: 20px; }
.perf-section-heading h2 { font-size: clamp(25px, 3.4vw, 38px); letter-spacing: -.045em; line-height: 1.16; font-weight: 760; text-wrap: balance; }
.perf-section-heading p { margin-top: 9px; color: var(--quiet); font-size: 14px; line-height: 1.65; text-wrap: pretty; }
.perf-section-heading .perf-date { font-family: var(--mono); font-size: 12px; white-space: nowrap; }
.perf-highlights { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 13px; }
.perf-highlight {
  --accent: var(--iris-ink);
  --wash: var(--iris-wash);
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: clamp(17px, 2.6vw, 28px);
  border: 1px solid color-mix(in srgb, var(--accent) 23%, var(--line));
  border-radius: 19px;
  background: linear-gradient(145deg, var(--wash), var(--panel) 90%);
}
.perf-highlight[data-color="mint"] { --accent: var(--mint-ink); --wash: var(--mint-wash); }
.perf-highlight[data-color="amber"] { --accent: var(--amber-ink); --wash: var(--amber-wash); }
.perf-highlight:hover { border-color: var(--accent); box-shadow: 0 10px 25px #2419440c; }
.perf-highlight-head { display: flex; justify-content: space-between; align-items: center; color: var(--accent); }
.perf-highlight h3 { margin-top: 21px; font-size: 16px; font-weight: 690; }
.perf-big-value { margin-top: 6px; color: var(--accent); font-size: clamp(35px, 4.8vw, 57px); font-weight: 760; letter-spacing: -.065em; line-height: 1.13; font-variant-numeric: tabular-nums; }
.perf-big-value span { font-size: .31em; letter-spacing: -.02em; }
.perf-card-copy { margin-top: 8px; font-size: 13px; line-height: 1.55; color: var(--quiet); }
.perf-card-count { margin-top: auto; padding-top: 17px; font-size: 13px; font-weight: 650; color: var(--accent); }

.perf-filters { display: flex; align-items: center; gap: 3px; flex-shrink: 0; padding: 3px; border: 1px solid var(--line); border-radius: 10px; background: var(--surface); }
.perf-filters button { min-height: 34px; padding: 0 11px; border: 0; border-radius: 7px; background: transparent; color: var(--quiet); cursor: pointer; font-size: 13px; white-space: nowrap; }
.perf-filters button[aria-pressed="true"] { background: var(--panel); color: var(--ink); box-shadow: 0 1px 3px #20133b16; font-weight: 650; }
.perf-results-panel { overflow: clip; border: 1px solid var(--line); border-radius: 17px; background: var(--panel); }
.perf-results-table { width: 100%; border-collapse: collapse; font-size: 14px; font-variant-numeric: tabular-nums; }
.perf-results-table :is(th, td) { padding: 13px clamp(10px, 2.2vw, 24px); text-align: left; border-bottom: 1px solid var(--line); }
.perf-results-table thead { background: var(--surface); }
.perf-results-table thead th { font-size: 13px; font-weight: 680; white-space: normal; }
.perf-results-table :is(th, td):last-child { text-align: right; white-space: nowrap; }
.perf-results-table tbody tr:last-child :is(th, td) { border: none; }
.perf-results-table tbody th { width: 35%; font-weight: 650; }
.perf-results-table tbody tr:hover { background: color-mix(in srgb, var(--focus) 4%, var(--panel)); }
.perf-results-table th small { display: block; margin-top: 4px; color: var(--quiet); font-size: 11px; font-weight: 450; line-height: 1.4; }
.perf-results-table th a:hover { text-decoration: underline; text-underline-offset: 3px; }
.perf-gap { width: 49%; }
.perf-gap strong { display: inline-block; min-width: 57px; font-size: 14px; font-weight: 650; white-space: nowrap; }
.perf-gap small { color: var(--quiet); font-size: 10px; }
.perf-track { display: inline-block; width: calc(100% - 70px); margin-inline-end: 10px; vertical-align: 2px; height: 6px; border-radius: 999px; background: var(--surface); }
.perf-track > span { display: block; height: 100%; border-radius: inherit; background: #8a6ee0; }
.perf-track > .perf-track-longer { background: #d4844d; }
.perf-unavailable { color: var(--quiet); }

.perf-repeat { padding: 0; margin: 0; list-style: none; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.perf-repeat li { display: grid; gap: 6px; padding: 15px 17px; border: 1px solid var(--line); border-radius: 11px; background: var(--panel); }
.perf-repeat strong { font-size: 14px; font-weight: 670; }
.perf-repeat span { color: var(--quiet); font-size: 13px; }
.perf-repeat [data-changed] { color: var(--amber-ink); }
.perf-method { margin-top: 27px; border: 1px solid var(--line); border-radius: 13px; background: var(--panel); }
.perf-method summary { display: flex; justify-content: space-between; align-items: center; padding: 15px 17px; list-style: none; cursor: pointer; font-weight: 650; font-size: 14px; }
.perf-method summary::-webkit-details-marker { display: none; }
.perf-method[open] summary svg { rotate: 180deg; }
.perf-method > div { display: grid; gap: 10px; padding: 0 17px 17px; font-size: 13px; color: var(--quiet); line-height: 1.65; }
.perf-method pre { margin: 0; padding: 10px 13px; border-radius: 8px; background: var(--surface); color: var(--ink); }

@media (max-width: 760px) {
  .perf-page { width: calc(100% - 36px); }
  .perf-hero { grid-template-columns: 1fr; }
  .perf-device { max-width: 400px; }
  .perf-results-heading { align-items: start; flex-direction: column; }
}
@media (max-width: 560px) {
  .perf-hero { padding: 26px 20px; }
  .perf-intro h1 { font-size: clamp(36px, 11vw, 54px); }
  .perf-intro > p { margin-top: 13px; }
  .perf-jump { margin-top: 18px; }
  .perf-section-heading { align-items: start; flex-direction: column; gap: 6px; }
  .perf-highlights { grid-template-columns: 1fr; }
  .perf-highlight h3 { margin-top: 12px; }
  .perf-card-count { padding-top: 10px; }
  .perf-results-table tbody th { width: 35%; overflow-wrap: anywhere; }
  .perf-gap { width: 40%; }
  .perf-gap strong { min-width: auto; }
  .perf-track { display: block; width: 100%; margin: 0 0 5px; }
  .perf-results-table :is(th, td):last-child { white-space: normal; }
  .perf-repeat { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
