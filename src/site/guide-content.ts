import { name, peerDependencies, version } from '../../package.json'
import type { GuideSlug } from './guide-index'

interface Section {
  title: string
  body: string
  code?: string
  action?: [string, string]
}

export function sections(slug: GuideSlug, english: boolean): Section[] {
  const t = (zh: string, en: string) => english ? en : zh
  const install = `npm install ${name}`
  switch (slug) {
    case 'vue-liquid-glass':
      return [
        {
          title: t('安装组件库', 'Install the library'),
          body: t(`在 Vue 3 项目中运行下面的命令，确保 Vue 版本满足 ${peerDependencies.vue}。安装后在应用入口引入一次样式。这个例子把样式放在组件里，方便直接复制到 App.vue。`,
            `Run this in an existing Vue ${peerDependencies.vue} project. Import the stylesheet once in your app entry. This standalone App.vue example includes it so you can paste the entire file.`),
          code: install,
        },
        {
          title: t('把按钮放在色块交界处', 'Place a button over two colors'),
          body: t('纯色背景很难看出折射。下面的两个色块用普通元素绘制，边界从按钮下方穿过。按住按钮并轻轻移动，观察边界在按钮边缘的位置。',
            'Refraction is hard to spot on a solid background. Two ordinary elements form a boundary under the button. Press and move slightly to see the boundary shift at the rim.'),
          code: `<script setup lang="ts">
import { GlassButton } from '${name}'
import '${name}/style.css'
</script>

<template>
  <div data-glass-snapshot-root style="position:relative;display:grid;place-items:center;height:180px;background:#c4daf8">
    <div aria-hidden="true" style="position:absolute;inset:0 0 0 50%;background:#fbcf93;pointer-events:none"></div>
    <GlassButton surface="liquid">${t('按住试试', 'Press and hold')}</GlassButton>
  </div>
</template>`,
          action: ['/components/button', t('试用玻璃按钮', 'Try GlassButton')],
        },
        {
          title: t('按钮能点，但看不到玻璃？', 'The button works but looks flat?'),
          body: t('先确认样式已加载、背景没有被不透明容器挡住。再检查浏览器能否创建 WebGL2 上下文。没有 WebGL2 时，按钮会显示 CSS 备用样式。',
            'Check the stylesheet and make sure no opaque wrapper covers the backdrop. If the browser cannot create a WebGL2 context, the button uses its CSS fallback.'),
          action: ['/guide/webgl-refraction', t('检查背景采样', 'Check backdrop sampling')],
        },
      ]
    case 'ios-liquid-glass':
      return [
        {
          title: t('选择合适的导航控件', 'Pick a navigation control'),
          body: t('底部切换“首页”和“收藏”等目的地时使用 GlassTabBar。只想在一张图表上切换周、月视图时，使用 GlassTabs。这里实现的是网页交互，使用 Vue 组件即可。',
            'Use GlassTabBar for destinations such as Home and Saved. Use GlassTabs for switching the period of a single chart. Both are web controls rendered by Vue.'),
          action: ['/components/tabs', t('试用分段切换', 'Try segmented tabs')],
        },
        {
          title: t('切换标签时保留草稿', 'Keep a draft across tabs'),
          body: t('为每个标签和面板设置相同的 value。在首页输入一行文字，切到收藏再回来。默认会保留输入。需要释放较重的内容时，可为面板设置 :keep-mounted="false"。',
            'Match each panel to its item by value. Type on Home, switch to Saved and return. The draft persists by default. Set :keep-mounted="false" on a panel to unmount its content when hidden.'),
          code: `<script setup lang="ts">
import { GlassTabBar, GlassTabBarPanel } from '${name}'
import '${name}/style.css'

const items = [
  { value: 'home', label: '${t('首页', 'Home')}' },
  { value: 'saved', label: '${t('收藏', 'Saved')}' },
]
</script>

<template>
  <GlassTabBar inline surface="hybrid" :items="items" default-value="home">
    <GlassTabBarPanel value="home">
      <label>${t('草稿', 'Draft')} <input /></label>
    </GlassTabBarPanel>
    <GlassTabBarPanel value="saved">${t('暂无收藏', 'Nothing saved yet')}</GlassTabBarPanel>
  </GlassTabBar>
</template>`,
          action: ['/components/tab-bar#examples', t('体验拖动和面板切换', 'Try dragging between panels')],
        },
        {
          title: t('放到手机屏幕底部', 'Move the bar to the bottom'),
          body: t('去掉 inline 后，给页面底部留出导航栏和安全区域的空间。用长列表检查最后一个条目能否移到导航栏上方。图标模式也要给每项保留 label。',
            'Remove inline and reserve space for the bar and safe area. Scroll a long list until the last row sits above the bar. Keep a label on each item even in icon-only mode.'),
        },
      ]
    case 'glassmorphism-vs-liquid-glass':
      return [
        {
          title: t('文字面板先看对比度', 'Start with text contrast'),
          body: t('如果只想让照片上的正文更清楚，半透明底色加 backdrop-filter: blur(12px) 就能柔化背景。仍要在最亮、最暗的图片上检查文字对比度。也可以直接选 GlassCard 的 frosted 材质。',
            'For text over a photo, a translucent fill and backdrop-filter: blur(12px) can soften distracting details. Check contrast on the brightest and darkest images. GlassCard also offers a frosted surface.'),
          action: ['/components/card', t('对照卡片材质', 'Compare card surfaces')],
        },
        {
          title: t('想让边缘弯折背景时选折射', 'Use refraction to bend edges'),
          body: t('把一条直线放在按钮背后。模糊会让直线变软，折射会让它在边缘弯曲。LiquidGlass-Vue 的 WebGL2 渲染器会根据玻璃形状改变采样位置，并用轻微色散表现轮廓。',
            'Place a straight line behind a button. Blur softens the line. Refraction bends it at the edges. The WebGL2 renderer in LiquidGlass-Vue shifts the sample position according to the lens shape and adds subtle color separation.'),
          action: ['/guide/vue-liquid-glass', t('复制双色背景示例', 'Copy the two-color example')],
        },
        {
          title: t('如何比较实际开销', 'Compare the cost in your app'),
          body: t('在相同背景上分别试用 liquid、hybrid 和 frosted。先静置，再滚动和拖动。观察长帧和文字可读性，最后关闭 WebGL2 确认操作仍然可用。材质名称本身不能预测设备上的耗时。',
            'Compare liquid, hybrid and frosted against the same backdrop. Test at rest, while scrolling and while dragging. Look for long frames and legibility issues, then check the fallback with WebGL2 disabled. Surface names alone do not predict cost.'),
          action: ['/playground', t('在实验室调节材质', 'Try surfaces in the playground')],
        },
      ]
    case 'webgl-refraction':
      return [
        {
          title: t('第一步，取得玻璃后面的画面', 'Capture the backdrop'),
          body: t('渲染器将支持的背景元素绘制到画布，再上传到 GPU 纹理。用 data-glass-snapshot-root 指定采样区域时，把玻璃和背景放在同一个容器内。调试时先换成两个简单色块，排除图片加载问题。',
            'The renderer paints supported backdrop elements into a canvas and uploads it as a GPU texture. When using data-glass-snapshot-root, put the glass and backdrop inside the same container. Start with two plain color blocks to rule out image loading issues.'),
        },
        {
          title: t('第二步，改变采样位置', 'Offset the sample position'),
          body: t('玻璃边缘的表面方向变化更大，着色器会从邻近位置读取背景像素。refraction 控制偏移强度，dispersion 控制不同颜色通道的分离。先把色散设为 0，只调折射，再逐步加回色散。',
            'The surface direction changes near the rim, so the shader reads neighboring pixels. Refraction controls displacement and dispersion separates color channels. Set dispersion to zero first, adjust refraction, then add dispersion back gradually.'),
          action: ['/playground', t('打开玻璃实验室', 'Open the playground')],
        },
        {
          title: t('背景视频不更新或图片缺失', 'Troubleshoot video and images'),
          body: t('对持续变化的背景，在需要跟随的玻璃层开启 live。跨域图片和视频还需要资源服务器允许跨域读取，并在设置 src 前设置 crossorigin。不可读的画布会被跳过，开启 live 也不会改变浏览器的读取权限。',
            'Enable live on each glass layer that must follow a changing backdrop. For external images and video, configure CORS on the media server and set crossorigin before src. Unreadable canvases are skipped. Enabling live does not grant read access.'),
          action: ['/components/card#api', t('查看 GlassCard 参数', 'Read the GlassCard API')],
        },
      ]
    case 'react-to-vue':
      return [
        {
          title: t('先核对包名和默认材质', 'Check the package and surface defaults'),
          body: t(`LiquidGlass-Vue 是 Bilal Abdullah Gürşen 的 React Liquid Glass UI 的 Vue 移植版。Vue 项目安装 ${name}。组件库默认使用 liquid，官网常规示例显式使用 hybrid。迁移时先写明 surface，再比较外观。`,
            `LiquidGlass-Vue ports Bilal Abdullah Gürşen’s React Liquid Glass UI to Vue. Install ${name} in your Vue project. The library defaults to liquid while most site examples opt into hybrid. Set surface explicitly before comparing the two.`),
          action: ['/guide/introduction', t('查看项目来源', 'See project origins')],
        },
        {
          title: t('把 value 和 onValueChange 换成 v-model', 'Map value and onValueChange to v-model'),
          body: t('以选择框为例，把选中值放进 ref。每项的 value 是提交值，label 是可读名称，自定义字段可在 #option 插槽中使用。',
            'For a controlled select, store the selected string in a ref. Each value is submitted to the form, each label names the choice, and the #option slot can use custom fields.'),
          code: `<script setup lang="ts">
import { ref } from 'vue'
import { GlassSelect } from '${name}'
import '${name}/style.css'

const city = ref<string | null>('sh')
const options = [
  { value: 'sh', label: '${t('上海', 'Shanghai')}', code: 'SHA' },
  { value: 'bj', label: '${t('北京', 'Beijing')}', code: 'BJS' },
]
</script>

<template>
  <GlassSelect v-model="city" name="city" label="${t('城市', 'City')}" :options="options">
    <template #option="{ option }">{{ option.label }} · {{ option.code }}</template>
  </GlassSelect>
</template>`,
          action: ['/components/select#examples', t('试用搜索和表单重置', 'Try search and form reset')],
        },
        {
          title: t('检查未选、重置与提交', 'Check empty, reset and submitted values'),
          body: t('传入 null 表示未选。省略 v-model 并提供 default-value 时，选择框会自行管理选中值。用 FormData 核对提交的是选项的 value，并测试按 Escape 关闭列表后焦点的位置。',
            'Pass null for no selection. To let the select own its value, omit v-model and set default-value. Check the submitted value with FormData and test where focus returns after Escape.'),
        },
      ]
    case 'mobile-performance':
      return [
        {
          title: t('先选择有代表性的交互', 'Choose a representative interaction'),
          body: t('在目标手机上分别测试首次进入、拖动一个滑块和滚动长列表。先用静态背景，再换成真实图片或视频。把是否开启 live、屏幕像素比和组件数量一起记录下来。',
            'On your target phone, test first load, a single slider drag and a long scroll. Compare a static backdrop with your own image or video. Record the live setting, device pixel ratio and number of controls.'),
          action: ['/components/slider', t('试用滑块', 'Try a slider')],
        },
        {
          title: t('如何解读一次对照测试', 'Read a measured comparison'),
          body: t('在 0.10.0 发布前的四轮交替测试中，八个滑块联动时，WebGL 缓冲区间复制次数的中位数从 897 降到 0。拖第一项时，从移动事件到下一次画布复制的中位数从 32.75 ms 变为 33.75 ms，差异未过判定门槛。',
            'In four alternating rounds before the 0.10.0 release, the median number of WebGL framebuffer blits for eight linked sliders fell from 897 to zero. Dragging the first slider took 32.75 ms before and 33.75 ms after, measured from input to the next canvas copy. The difference did not clear the threshold.'),
        },
        {
          title: t('模拟结果能说明什么', 'What the simulation tells you'),
          body: t('测试使用 M4 Pro 上的 Chrome 159，模拟 393 × 780 触屏，DPR 2，主线程降速 6 倍，GPU 全速。这些数据可用于比较实现，无法推算某款手机的帧率、功耗或屏幕实际显示时间。',
            'Chrome 159 ran on an M4 Pro with a 393 × 780 touch viewport, DPR 2, 6× CPU slowdown and full GPU speed. This setup compares implementations. It cannot predict frame rate, power consumption or display latency on a particular phone.'),
          action: ['/perf', t('查看交互测试方法', 'Explore the test methods')],
        },
        {
          title: t('检查降级和返屏', 'Check fallback and re-entry'),
          body: t('启用系统的减少动态效果选项，再测试滑动、取消和键盘。让组件滚出视口几秒后返回，检查最后一帧和新背景的衔接。没有 WebGL2 时还要确认备用样式、触摸与提交值。',
            'Repeat the interaction with reduced motion enabled. Scroll away for a few seconds and back to check the transition from the retained frame to the fresh backdrop. Without WebGL2, check fallback styles, touch and submitted values.'),
        },
      ]
    case 'faq':
      return [
        {
          title: t('需要哪个版本的 Vue？', 'Which versions of Vue work?'),
          body: t(`LiquidGlass-Vue ${version} 声明的 Vue 依赖范围是 ${peerDependencies.vue}。组件库内置 TypeScript 声明，不需要安装额外的类型包。`,
            `LiquidGlass-Vue ${version} declares Vue ${peerDependencies.vue} as its peer dependency. TypeScript declarations are included in the package.`),
          action: ['/guide', t('查看安装步骤', 'Read the installation steps')],
        },
        {
          title: t('为什么组件只有文字，没有样式？', 'Why is my component unstyled?'),
          body: t('在应用入口引入样式一次，并确认构建产物包含对应的 CSS。若布局正常但缺少折射，请检查 WebGL2 是否可用。',
            'Import the stylesheet once from the application entry and check that CSS is included in the build. If the layout works but refraction is missing, check WebGL2 availability.'),
          code: `import '${name}/style.css'`,
        },
        {
          title: t('可以用于服务端渲染吗？', 'Can I use server-side rendering?'),
          body: t('可以。服务端输出初始内容，浏览器挂载后再初始化玻璃效果。保持两端初始值一致，并在挂载后访问 window、document 或画布。',
            'Yes. The server renders the initial content and the browser initializes glass effects after mounting. Use matching initial values and access window, document or canvas APIs after mounting.'),
        },
        {
          title: t('怎样让组件和官网演示的材质一致？', 'How can I match the demo surfaces?'),
          body: t('常规演示可用 GlassSurfaceProvider 设置 surface="hybrid"，卡片示例可单独使用 surface="frosted"。组件自身设置的材质优先于外层提供的值。',
            'Set surface="hybrid" on GlassSurfaceProvider for most demos and surface="frosted" on a card. A surface set directly on the component takes precedence over the provider.'),
          action: ['/components/card', t('比较卡片外观', 'Compare card styles')],
        },
        {
          title: t('没有 WebGL2 能使用吗？', 'What if WebGL2 is unavailable?'),
          body: t('基础交互可继续使用 CSS 备用样式，实时折射和部分转场效果会受限。调用 sweepPage 时，如果返回 false，调用方需要自行完成一次页面更新。',
            'Controls keep their basic interactions with CSS fallbacks. Real-time refraction and some transitions are limited. If sweepPage returns false, run the page update once yourself.'),
          action: ['/components/sweep', t('查看转场示例', 'See the sweep example')],
        },
      ]
  }
}
