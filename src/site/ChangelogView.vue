<script setup lang="ts">
import { computed } from 'vue'
import { ArrowRight, ArrowUpRight, ChevronDown } from 'lucide-vue-next'
import { version } from '../../package.json'
import { catalog } from './catalog'
import { locale, t, sitePath } from './locale'
import { componentUpdateKey, componentUpdates } from './component-updates'

const releases = new Map<string, Array<(typeof componentUpdates)[number]>>()
for (const update of componentUpdates) {
  const release = releases.get(update.version)
  if (release) release.push(update)
  else releases.set(update.version, [update])
}

const components = new Map(catalog.map(item => [item.slug, item]))
const previewCount = 3

function releaseGroups(changes: typeof componentUpdates) {
  const rows = changes.map(change => ({ ...change, entry: components.get(change.component)! }))
  // Keep the highlights visible. Short releases need no disclosure.
  if (import.meta.env.SSR) return [rows.slice(0, previewCount)]
  return rows.length > previewCount + 1 ? [rows.slice(0, previewCount), rows.slice(previewCount)] : [rows]
}

const updates = [
  {
    date: '2026-12-31',
    title: ['待发布 · 窄屏文档目录、导航和搜索', 'Upcoming · Mobile documentation, navigation and search'],
    description: [
      '窄屏文档目录在浏览器空闲时或首次展开时准备。展开主导航后，Tab 可进入菜单，Esc 返回菜单按钮。编辑搜索词后，列表回到第一项，高亮与回车打开的目标保持一致。',
      'On narrow screens, the documentation menu loads when the browser is idle or when opened, whichever comes first. Tab enters the open navigation and Escape returns to the menu button. Editing a search brings the first match back into view so Enter opens the highlighted result.',
    ],
    link: { path: '/components', label: ['浏览组件', 'Browse components'] },
  },
  ...Array.from(releases, ([release, changes]) => ({
    date: changes[0].date,
    title: release === 'unreleased' ? ['待发布组件更新', 'Upcoming component updates']
      : release === '0.11.0' ? ['v0.11.0 滑块触摸响应、选择框和搜索框尺寸、轻量渲染', 'v0.11.0 Slider touch response, Select and Search sizes, and lightweight rendering']
      : release === '0.10.0' ? ['v0.10.0 异步弹窗、表单与导航增强，优化玻璃渲染', 'v0.10.0 Async dialogs, forms, navigation and glass rendering']
      : release === '0.9.0' ? ['v0.9.0 优化玻璃首次绘制与滚动，分段控件支持实时采样', 'v0.9.0 Glass startup and scrolling improvements, live backgrounds for Tabs']
      : release === '0.8.0' ? ['v0.8.0 新增磨砂和混合玻璃、弹性导航与分组搜索', 'v0.8.0 Frosted and hybrid glass, elastic navigation and grouped search']
      : release === '0.7.4' ? ['v0.7.4 底部导航栏拖动预览', 'v0.7.4 Tab Bar drag preview']
      : release === '0.7.3' ? ['v0.7.3 底部导航栏外观更新', 'v0.7.3 Tab Bar styling']
      : release === '0.7.2' ? ['v0.7.2 玻璃单选框', 'v0.7.2 Radio']
      : release === '0.7.1' ? ['v0.7.1 底部抽屉关闭按钮', 'v0.7.1 Sheet close button']
      : release === '0.7.0' ? ['v0.7.0 底部抽屉与滑动列表退场动画', 'v0.7.0 Sheet and Swipe List exit animations']
      : release === '0.6.0' ? ['v0.6.0 底部导航栏', 'v0.6.0 Tab Bar']
      : release === '0.6.1' ? ['v0.6.1 手风琴布局修复', 'v0.6.1 Accordion layout fix']
      : [`v${release} 组件交互修复`, `v${release} Component interaction fixes`],
    groups: releaseGroups(changes),
    links: release === '0.11.0' ? [
      { path: '/components/slider#examples', label: ['体验触摸拖动', 'Try touch dragging'] },
      { path: '/components/select#examples', label: ['查看选择框尺寸', 'Explore Select sizes'] },
      { path: '/components/search#examples', label: ['查看搜索框尺寸', 'Explore Search sizes'] },
    ] : release === '0.10.0' ? [
      { path: '/components/slider#examples', label: ['体验滑块', 'Try the slider'] },
      { path: '/components/tab-bar#examples', label: ['查看导航面板', 'Explore tab panels'] },
      { path: '/components/select#api', label: ['查看面板材质', 'View panel surfaces'] },
      { path: '/components/dialog#api', label: ['自定义对话框底色', 'Customize dialog tints'] },
    ] : release === '0.9.0' ? [
      { path: '/components/tabs#api', label: ['查看 GlassTabs 参数', 'View the GlassTabs API'] },
    ] : release === '0.8.0' ? [
      { path: '/playground', label: ['对比四种玻璃', 'Compare four surfaces'] },
    ] : release === '0.7.1' ? [
      { path: '/components/sheet#examples', label: ['查看通知中心示例', 'View the notification example'] },
    ] : release === '0.7.0' ? [
      { path: '/components/swipe-list#examples', label: ['切换退场动画', 'Try exit animations'] },
    ] : release === '0.6.1' ? [
      { path: '/components/accordion#examples', label: ['查看手风琴示例', 'View Accordion examples'] },
    ] : [],
  })),
  {
    date: '2026-12-28',
    title: ['v0.10.0 · 隔离单个玻璃视图的绘制异常', 'v0.10.0 · Isolate glass rendering errors'],
    description: [
      '共享渲染器中，一个视图的动画更新或绘制出错时，其他视图可以继续更新。出错的视图在下次需要重绘时重试。',
      'If one view fails during animation or drawing, the shared renderer continues updating other views. The affected view retries on its next redraw.',
    ],
    link: { path: '/components/button', label: ['查看玻璃按钮', 'View glass buttons'] },
  },
  {
    date: '2026-12-27',
    title: ['v0.10.0 · 官网首屏预渲染', 'v0.10.0 · Prerendered website pages'],
    description: [
      '直接打开组件文档或指南时，浏览器可以先显示标题、正文和导航链接，随后加载交互预览。页面沿用已保存的语言和主题。',
      'When you open a component page or guide directly, headings, text and navigation links can appear before interactive previews load. The site keeps your language and theme preferences.',
    ],
    link: { path: '/guide', label: ['查看安装指南', 'Read the installation guide'] },
  },
  {
    date: '2026-12-27',
    title: ['v0.10.0 · 官网默认材质调整', 'v0.10.0 · New default surfaces on the website'],
    description: [
      '首页和常规组件示例默认展示混合玻璃，卡片示例默认展示磨砂玻璃。切换材质后，复制的示例代码会使用当前选择。组件库仍默认使用液态玻璃。',
      'The homepage and most demos start with hybrid glass. The card demo starts with frosted glass. Copied examples reflect the selected surface. The library still defaults to liquid glass.',
    ],
    links: [
      { path: '/', label: ['切换首页材质', 'Try the homepage surfaces'] },
      { path: '/components/card', label: ['查看卡片示例', 'View the card demo'] },
    ],
  },
  {
    date: '2026-12-27',
    title: ['v0.10.0 · 文档页面与示例代码按需加载', 'v0.10.0 · Load documentation and example code on demand'],
    description: [
      '直接访问首页、目录或组件详情时，浏览器会预加载当前页面需要的模块。按下或聚焦首页滑动入口可提前加载目录。组件详情只加载当前组件所选语言的文档和更新记录。打开「代码」时才请求示例源码。加载失败时可点击「重新加载」刷新整页。',
      'Direct visits preload modules for the requested page. Pressing or focusing the homepage slider starts loading the catalog. Component pages load documentation and updates only for the current component and language. Opening Code requests the example source. If loading fails, choose Reload to refresh the page.',
    ],
    links: [
      { path: '/components', label: ['浏览组件目录', 'Browse the catalog'] },
      { path: '/components/button#examples', label: ['查看按钮示例', 'View button examples'] },
    ],
  },
  {
    date: '2026-12-27',
    title: ['v0.10.0 · 支持严格的 TypeScript 模块解析', 'v0.10.0 · Support strict TypeScript resolution'],
    description: [
      '安装包为独立的样式入口提供了类型声明。使用 Bundler 或 NodeNext 的项目可以开启副作用导入检查，并继续按原来的路径引入组件和样式。',
      'The package includes a declaration for the stylesheet entry. Projects using Bundler or NodeNext can check side-effect imports while keeping the same component and stylesheet paths.',
    ],
    links: [{ path: '/guide', label: ['查看安装与引入方式', 'See installation and imports'] }],
  },
  {
    date: '2026-12-27',
    title: ['v0.10.0 · 玻璃背景采样与离屏回收', 'v0.10.0 · Glass backdrop sampling and offscreen cleanup'],
    description: [
      '玻璃按同批通知中最后的可见状态绘制。背景快照跳过浏览器禁止读取的媒体，后续采样会重新检查动态画布和视频。已绘制的玻璃持续离屏约两秒后可释放中间纹理，返回视口时保留上一帧，直到新画面就绪。',
      'Glass uses the last visibility notification in each batch. Snapshots skip media the browser cannot read and recheck canvases and videos on later samples. After about two seconds offscreen, a rendered view can release intermediate textures. The last frame stays visible until the next draw.',
    ],
    links: [
      { path: '/components/card#api', label: ['查看卡片背景采样选项', 'View card sampling options'] },
      { path: '/components/tabs#examples', label: ['查看分段控件示例', 'View Tabs examples'] },
    ],
  },
  {
    date: '2026-12-25',
    title: ['首页新增沙丘和极光，五张风景自动轮播', 'Five rotating landscapes, including dunes and aurora'],
    description: [
      '首页从云谷开始，每 3 秒切换一次风景。手动选择后重新计时，离开首屏或切到后台时暂停。开启减少动态效果后可手动切换。修复开场后玻璃短暂泛白和切换风景时材质条残留上一张图片颜色的问题。',
      'The homepage starts in the valley and changes scenes every three seconds. Choosing a scene restarts the timer. Rotation pauses offscreen and in background tabs. With reduced motion, scenes change manually. Glass no longer flashes white after the intro, and the material selector follows the scene as it fades.',
    ],
    links: [{ path: '/', label: ['体验首页轮播', 'Explore the scenes'] }],
  },
  {
    date: '2026-12-24',
    title: ['沉浸式首页与文档导航', 'Interactive homepage and documentation navigation'],
    description: [
      '在山湖、海岸和云谷之间切换，调节透明度，对比三种玻璃材质。首页默认使用液态玻璃和 50% 透明度。文档目录默认展开全部分类，可单独收起。网站首次访问使用浅色主题，之后记住你的选择。',
      'Switch between lake, coast and valley scenes to compare three glass surfaces and adjust transparency. The homepage starts with liquid glass at 50% transparency. Documentation groups open by default and collapse independently. The site starts in light mode and remembers your choice.',
    ],
    links: [{ path: '/', label: ['体验新版首页', 'Try the new homepage'] }],
  },
  {
    date: '2026-12-19',
    title: ['玻璃实验室与示例代码', 'Glass Playground and example code'],
    description: [
      '选择材质预设，调节折射、色散和磨砂等参数，拖动玻璃观察效果。自选背景图片仅在本地处理。修复 Windows 换行导致复制示例时保留站内翻译依赖的问题。',
      'Choose a material preset, adjust refraction, dispersion and blur, and drag the glass over a background. Your photos stay on your device. Copied examples now omit the site translation import even with Windows line endings.',
    ],
    links: [{ path: '/playground', label: ['打开玻璃实验室', 'Open the playground'] }],
  },
  {
    date: '2026-12-17',
    title: ['首页入场动画', 'Homepage introduction'],
    description: [
      '恢复首页入场动画和标题分段显示。移动端浏览器重复触发尺寸更新时，动画可以继续播放。',
      'The homepage introduction and staged title reveal are back. Redundant resize events on mobile no longer interrupt the animation.',
    ],
  },
  {
    date: '2026-12-14',
    title: ['v0.5.2 大视口扫幕显存优化与组件目录滚动提速', 'v0.5.2 Lower sweep GPU memory on large displays and smoother catalog scrolling'],
    description: [
      '高分桌面和大窗口下触发 sweepPage 时改为由 WebGL 波浪直接完成过渡，绕过全屏 View Transition 快照，并及时释放聚拢画布、临时截图画布和转场纹理，显著降低转场瞬间的 GPU 显存峰值。组件目录页静止背景光，滚动期间复用随卡片移动的玻璃缓存并在不透明卡片内限定背景采样范围（组件展开超出卡片时自动回退整页采样）。',
      'On high-DPI and large desktop viewports, sweepPage now renders the transition directly in the WebGL wave without full-screen View Transition snapshots, and releases gather, capture and transition buffers promptly to cut peak GPU memory. The component catalog keeps its ambient light still, reuses glass reflections while scrolling until motion settles, and scopes snapshots to opaque cards with automatic full-page fallback when a control expands past the card.',
    ],
    links: [
      { path: '/components/sweep', label: ['查看扫幕转场', 'View Sweep'] },
      { path: '/components', label: ['浏览组件目录', 'Browse Components'] },
    ],
  },
  {
    date: '2026-12-14',
    title: ['v0.5.1 长列表、扫幕转场与玻璃渲染优化', 'v0.5.1 Faster lists, smoother transitions and glass rendering fixes'],
    description: [
      '下拉列表从第八项起同时展开，长列表可以更早滚动。拖动按钮时阴影不再跳动，玻璃背后的多行高亮和边框也会逐行绘制。按钮操作完成后直接展开波浪，浅色页面的波浪边缘更清晰。首页首次滑动时会复用未变化的背景快照，大幅背景图则异步解码，减少卡顿。',
      'Long lists unlock scrolling sooner because options from the eighth onward appear together. Button shadows stay steady during drags, and wrapped highlights and borders render line by line. Waves start when an action completes and have clearer edges on light pages. The home slider reuses an unchanged background on first pull, and large background images decode asynchronously.',
    ],
    links: [
      { path: '/components/select', label: ['查看选择器', 'View Select'] },
      { path: '/components/sweep', label: ['查看扫幕转场', 'View Sweep'] },
    ],
  },
  {
    date: '2026-12-13',
    title: ['开放共享玻璃引擎（实验性 API）', 'Shared glass engine (experimental API)'],
    description: [
      '从 0.5.0 起，可从包入口导入 getGlassEngine 函数和 GlassEngine、GlassView 类型。自定义动画玻璃体可与内置组件共用渲染引擎，无需复制引擎源码。该接口仍处于实验阶段，后续版本可能调整。',
      'Version 0.5.0 exports getGlassEngine and the GlassEngine and GlassView types from the package root. Custom animated glass can share the renderer with built-in components without copying the engine source. This experimental API may change in future releases.',
    ],
  },
  {
    date: '2026-12-13',
    title: ['新增思考球（Thinking orbs）', 'Introducing Thinking orbs'],
    description: [
      'GlassThinkingOrbs 用九种粒子动效展示 Agent 的工作阶段。切换状态时，粒子会从思考时的球体变成检索时的雷达，或在撰写回复时逐行排列。传入 label 即可显示带文字扫光的玻璃胶囊，可分别调节玻璃透明度和动画速度。',
      'GlassThinkingOrbs animates nine agent states. Particles morph from a sphere while thinking into a radar sweep while searching, then form lines as the agent writes. Set label to show a glass pill with shimmering text. Glass tint and animation speed are independently adjustable.',
    ],
    link: { path: '/components/thinking-orbs', label: ['试用思考球', 'Try Thinking orbs'] },
  },
  {
    date: '2026-12-13',
    title: ['思考球共享动画帧，离屏时暂停绘制', 'Thinking orbs share an animation loop and pause offscreen'],
    description: [
      '同一页面的思考球共用一个绘制循环，目标帧率为 60 FPS。文字扫光与粒子同步刷新，撰写状态会跳过画面没有变化的帧。切到后台或滚出视口后暂停绘制，开启系统的减少动态效果选项后显示静态图形。',
      'All visible orbs share one animation loop targeting 60 FPS. Text shimmer follows the particle updates, and the writing state skips identical frames. Drawing pauses offscreen and in background tabs. Reduced motion shows a still frame.',
    ],
  },
  {
    date: '2026-12-13',
    title: ['首页新增互动音量卡和思考球', 'Interactive volume card and Thinking orbs on the homepage'],
    description: [
      '首页「动手试试」区域的玻璃卡片会实时折射两条反向流动的彩色色带。拖动滑杆或点击 ±10 按钮，卡片上的音量会同步更新。点按右下角的思考球，可依次体验思考、检索、执行和撰写四种状态。',
      'In “Try them out”, the volume card refracts two bands of color moving in opposite directions. Drag the slider or use the ±10 buttons to update the volume. Tap the orb to cycle through thinking, searching, working and writing.',
    ],
    link: { path: '/', label: ['前往首页体验', 'Try it on the homepage'] },
  },
  {
    date: '2026-12-13',
    title: ['精简组件示例工具栏', 'Simpler example toolbars'],
    description: [
      '组件示例右上角不再显示 .vue 文件名。预览和代码切换、动态背景等示例开关仍可使用。',
      'Component examples no longer show the .vue filename. The Preview and Code tabs and controls such as the moving background toggle remain available.',
    ],
  },
  {
    date: '2026-12-12',
    title: ['新增滑动操作列表', 'Swipeable action list'],
    description: [
      '新增 GlassSwipeList。每行可显示标题和正文，向左滑动或点按更多按钮可展开操作。同一时间只展开一行，行距和操作按钮圆角可调。官网示例可以切换动态背景，查看拖动和悬停时的玻璃效果。',
      'GlassSwipeList shows a title and description per row. Swipe left or use the More button to reveal actions, one row at a time. Row spacing and action corner radii are configurable. Turn on the moving background in the demo to see how the glass responds to dragging and hovering.',
    ],
    link: { path: '/components/swipe-list', label: ['试用滑动操作列表', 'Try the swipe list'] },
  },
  {
    date: '2026-12-12',
    title: ['组件目录的玻璃卡片跟随背景', 'Catalog glass cards follow the moving background'],
    description: [
      'GlassCard 示例使用 Open-Meteo 显示洛阳的当前温度和当天预报。组件目录里的色带移动时，天气卡片内的折射会同步更新。卡片滚出可视区域后暂停连续刷新。',
      'The GlassCard demo uses Open-Meteo to show the current temperature and today’s forecast in Luoyang. Refraction follows the moving color bands in the catalog and pauses when the card scrolls out of view.',
    ],
    link: { path: '/components/card', label: ['查看天气卡片', 'View the weather card'] },
  },
  {
    date: '2026-12-12',
    title: ['首页滑入目录时提前绘制首屏玻璃', 'The home swipe starts rendering glass in the first viewport'],
    description: [
      '从首页滑入目录时，首屏直接挂载真实组件并启动实时折射。下方卡片提前准备预览，滚动停下来再逐个启用交互。转场期间开始滚动会提前结束扫幕，省去一次页面取样。性能测试覆盖了转场后立刻下滑的场景。',
      'Swiping into the catalog mounts the real demos in the first viewport and starts rendering refraction. Cards farther down prepare previews before they enter view, then become interactive one at a time as scrolling settles. Starting to scroll during the transition ends the sweep and saves a page capture. The performance suite covers swiping in and immediately scrolling.',
    ],
    link: { path: '/components', label: ['浏览组件目录', 'Browse the component catalog'] },
  },
  {
    date: '2026-12-12',
    title: ['v0.3.0 菜单开合动效与组合 API', 'v0.3.0 Menu animation and composition API'],
    description: [
      'GlassMenu 的触发器玻璃朝菜单方向展开，略过目标后回弹，关闭时缩回触发器。新增可组合的触发器、菜单内容和菜单项，支持复选、单选、分组、子菜单、快捷键提示和按钮组触发。原有 label 和 items 写法继续可用。文档预览可用 GlassSwitch 切换常规和快速节奏。',
      'The trigger glass travels toward the menu, overshoots and settles, then shrinks back into the trigger on close. The composable API supports checkboxes, radios, groups, submenus, shortcut hints, and triggers inside button groups. The label and items API remains available. A GlassSwitch in the docs preview lets you switch between the two tempos.',
    ],
    link: { path: '/components/menu', label: ['查看菜单示例', 'View the menu examples'] },
  },
  {
    date: '2026-12-12',
    title: ['数字滚轮与可选的滑杆读数动画', 'Number reel and optional slider readout animation'],
    description: [
      '新增 GlassCounter。只有变化的数位会滚动，连续更新时会从当前位置继续。GlassSlider 可通过 roll-value 打开滚轮，默认直接显示读数。Slider 和 Tabs 主示例均展示数字滚动，启用减少动态效果时直接显示新值。',
      'GlassCounter rolls only the digits that change and continues from their current position on rapid updates. GlassSlider keeps its plain readout by default and enables the reel with roll-value. The main Slider and Tabs examples both demonstrate it. Reduced motion shows the new value immediately.',
    ],
    link: { path: '/components/slider', label: ['查看数字滚轮', 'Try the number reel'] },
  },
  {
    date: '2026-12-12',
    title: ['减少玻璃快照的样式读取', 'Fewer style reads for glass snapshots'],
    description: [
      'DOM 快照只在绘制需要时读取圆角，并复用布局和背景样式。主玻璃引擎、聚拢和扫幕关闭了未使用的 WebGL 深度与模板缓冲。',
      'DOM snapshots read corner radii only when drawing needs them and reuse layout and background style values. The main glass engine, gather effect, and sweep skip unused WebGL depth and stencil buffers.',
    ],
  },
  {
    date: '2026-12-12',
    title: ['按钮组新增展开标签示例', 'Expandable label example for button groups'],
    description: [
      'GlassButtonGroup 的主示例加入绿色返回按钮。按钮平时只显示箭头，悬浮或键盘聚焦时展开标签，展示选项的 reveal 用法。',
      'A green Back button in the main GlassButtonGroup example demonstrates the reveal option. It starts as an arrow and expands to show its label on hover or keyboard focus.',
    ],
    link: { path: '/components/button-group', label: ['查看按钮组示例', 'View the button group example'] },
  },
  {
    date: '2026-12-12',
    title: ['官网测试页与顶部导航', 'Website test results and navigation'],
    description: [
      '新增测试页，公开本项目的测试环境、结果和适用范围。顶部导航用玻璃高亮标记当前栏目，窄屏可以从菜单打开各页面。',
      'The new Tests page covers this project’s test setup, results, and what they apply to. The header highlights the active section with a glass indicator and folds into a menu on narrow screens.',
    ],
    link: { path: '/perf', label: ['查看测试结果', 'View test results'] },
  },
  {
    date: '2026-12-11',
    title: ['v0.2.0 新增玻璃轮播', 'v0.2.0 Glass carousel'],
    description: [
      '新增 GlassCarousel，用于横向或纵向浏览一组图片或卡片。两端可以淡出和折射，并支持循环与自动播放。',
      'Added GlassCarousel for browsing images or cards horizontally or vertically. Edges can fade and refract, and slides can loop or play automatically.',
    ],
    link: { path: '/components/carousel', label: ['查看轮播', 'View the carousel'] },
  },
  {
    date: '2026-12-11',
    title: ['玻璃渲染和组件总览更新', 'Glass rendering and component catalog'],
    description: [
      '减少静止玻璃的重复背景采样，修复单边框的折射、滚动时的反光、叠放阴影和扫幕高光。组件总览采用白底等高布局，搜索结果展开时浮在相邻卡片上方。',
      'Glass reuses more background samples when idle. This update also fixes refraction on single-sided borders, reflections during scrolling, overlapping shadows, and sweep highlights. The catalog uses white, equal-height cards with search results layered above neighboring demos.',
    ],
    link: { path: '/components', label: ['浏览组件', 'Browse components'] },
  },
  {
    date: '2026-12-11',
    title: ['新增 AI 接入指南', 'Coding agent guide'],
    description: [
      '新增 llms.txt、SKILL.md 和中英文组件文档。复制提示词给 Coding Agent，即可让它查阅组件 API 和 Vue 示例。',
      'The guide includes llms.txt, SKILL.md, and bilingual component documentation. Copy the prompt to give your coding agent a starting point for APIs and Vue examples.',
    ],
    link: { path: '/guide/ai', label: ['查看 AI 接入', 'View the AI guide'] },
  },
  {
    date: '2026-12-10',
    title: ['官网上线', 'Website launch'],
    description: [
      '上线 20 个组件和扫幕转场的交互预览与中英文文档。顶部导航支持语言切换和 GitHub Star 展示，浏览器标签页使用液态玻璃图标。',
      'The website launched with interactive previews and bilingual docs for 20 components and the sweep transition, a language picker and GitHub star count in the header, and a liquid glass favicon.',
    ],
  },
] as const

const updatesByDate = new Map<string, Array<(typeof updates)[number]>>()
for (const update of [...updates].sort((a, b) => b.date.localeCompare(a.date))) {
  const day = updatesByDate.get(update.date)
  if (import.meta.env.SSR && !day && updatesByDate.size >= 3) break
  if (day) day.push(update)
  else updatesByDate.set(update.date, [update])
}

const dateFormat = computed(() => new Intl.DateTimeFormat(locale.value, {
  dateStyle: 'medium',
  timeZone: 'UTC',
}))
</script>

<template>
  <article class="guide">
    <header class="page-head">
      <div class="breadcrumb">{{ t('开始使用', 'Getting started') }}</div>
      <div class="changelog-title">
        <h1>{{ t('更新日志', 'Changelog') }}</h1>
        <span class="version"><span class="sr-only">{{ t('当前版本', 'Current version') }} </span>v{{ version }}</span>
      </div>
    </header>

    <ol class="timeline">
      <li v-for="[date, day] in updatesByDate" :key="date" class="timeline-entry">
        <time :datetime="date">{{ dateFormat.format(new Date(date)) }}</time>
        <span class="timeline-line" aria-hidden="true"></span>
        <div class="timeline-detail">
          <section v-for="update in day" :key="update.title[0]" class="timeline-item">
            <h2>{{ t(update.title[0], update.title[1]) }}</h2>
            <p v-if="'description' in update">{{ t(update.description[0], update.description[1]) }}</p>
            <RouterLink v-for="link in ('links' in update ? update.links : 'link' in update ? [update.link] : [])"
              :key="link.path" class="text-link" :to="sitePath(link.path)">
              {{ t(link.label[0], link.label[1]) }}
              <ArrowRight :size="16" aria-hidden="true" />
            </RouterLink>
            <div v-if="'groups' in update" class="release-changes">
              <component v-for="(group, index) in update.groups" :key="index" :is="index ? 'details' : 'div'">
                <summary v-if="index">
                  <ChevronDown :size="16" aria-hidden="true" />
                  <span class="show-more">{{ t(`查看其余 ${group.length} 项更新`, `Show ${group.length} more updates`) }}</span>
                  <span class="show-less">{{ t('收起其余更新', 'Show fewer updates') }}</span>
                </summary>
                <ul role="list">
                  <li v-for="change in group" :key="componentUpdateKey(change)">
                    <RouterLink :to="sitePath(`/components/${change.component}`)" class="component-link">
                      {{ t(change.entry.name, change.entry.englishName) }}
                      <ArrowUpRight :size="14" aria-hidden="true" />
                    </RouterLink>
                    <div>
                      <h3>{{ t(...change.title) }}</h3>
                      <p>{{ t(...change.description) }}</p>
                    </div>
                  </li>
                </ul>
              </component>
            </div>
          </section>
        </div>
      </li>
    </ol>
  </article>
</template>

<style scoped>
.changelog-title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px clamp(12px, 1.4vw, 20px);
}

.version {
  padding: 5px 11px;
  border-radius: 999px;
  font: 600 14px/1.3 var(--mono);
  color: var(--focus);
  background: color-mix(in srgb, currentColor 9%, transparent);
  border: 1px solid color-mix(in srgb, currentColor 18%, transparent);
}

.timeline {
  margin: 32px 0 0;
  padding: 0;
  list-style: none;
}

.timeline-entry {
  display: grid;
  grid-template-columns: 136px 1px minmax(0, 1fr);
  column-gap: 22px;
}

.timeline-entry time {
  padding-top: 2px;
  color: var(--quiet);
  font-family: var(--mono);
  font-size: 15px;
  line-height: 20px;
}

.timeline-line {
  position: relative;
}

.timeline-line::after {
  content: '';
  position: absolute;
  inset: 11px 0 -11px;
  background: var(--line);
}

.timeline-line::before {
  content: '';
  position: absolute;
  top: 7px;
  left: -4px;
  z-index: 1;
  width: 9px;
  height: 9px;
  border: 2px solid var(--line-strong);
  border-radius: 50%;
  background: var(--page);
}

.timeline-entry:first-child .timeline-line::before {
  border-color: var(--focus);
  background: var(--focus);
}

.timeline-entry:last-child .timeline-line::after { display: none; }

.timeline-detail { padding-bottom: 32px; }
.timeline-entry:last-child .timeline-detail { padding-bottom: 0; }
.timeline-item { display: flex; flex-wrap: wrap; column-gap: 20px; }
.timeline-item > :is(h2, p) { flex-basis: 100%; min-width: 0; }
.timeline-item + .timeline-item { margin-top: 24px; }
.timeline-detail h2 { font-size: 23px; line-height: 1.3; }
.timeline-item > p { margin-top: 8px; color: var(--quiet); font-size: 16px; line-height: 1.7; }
.timeline-item > .text-link { min-height: 44px; font-size: 14px; color: var(--accent); }

.release-changes {
  flex-basis: 100%;
  min-width: 0;
  margin-top: 6px;
  container-type: inline-size;
}

.timeline-item h2 + .release-changes { margin-top: 14px; }
.release-changes ul { list-style: none; padding: 0; margin: 0; }
.release-changes li {
  display: grid;
  grid-template-columns: 9rem minmax(0, 1fr);
  column-gap: 20px;
  padding-block: 16px;
  border-top: 1px solid var(--line);
  overflow-wrap: anywhere;
}
.release-changes h3 { font-size: 16px; font-weight: 620; line-height: 24px; }
.release-changes p { margin-top: 4px; color: var(--quiet); font-size: 15px; line-height: 1.65; }
.component-link, .release-changes summary {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--accent);
  font-size: 14px;
  font-weight: 560;
  line-height: 24px;
}
.component-link { place-self: start; padding-block: 6px; margin-block: -6px; }
.component-link svg { flex: none; }
.component-link:hover, .release-changes summary:hover { text-decoration: underline; text-underline-offset: 3px; }
.release-changes details { border-top: 1px solid var(--line); }
.release-changes summary { min-height: 44px; cursor: pointer; list-style: none; }
.release-changes summary::-webkit-details-marker { display: none; }
.release-changes details[open] summary svg { transform: rotate(180deg); }
.release-changes details[open] .show-more, .release-changes details:not([open]) .show-less { display: none; }
.release-changes summary:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }

@container (max-width: 580px) {
  .release-changes li { grid-template-columns: minmax(0, 1fr); row-gap: 5px; }
}

@media (max-width: 530px) {
  .timeline { margin-top: 27px; padding-inline-start: 4px; }
  .timeline-entry { grid-template-columns: 1px minmax(0, 1fr); column-gap: 17px; }
  .timeline-line { grid-column: 1; grid-row: 1 / span 2; }
  .timeline-entry time { grid-column: 2; grid-row: 1; margin-bottom: 7px; }
  .timeline-detail { grid-column: 2; grid-row: 2; }
}
</style>
