// Shared by the router, the sidebar, the page head and the agent index.
export const guides = [
  {
    slug: 'vue-liquid-glass',
    label: ['液态玻璃入门', 'First glass effect'],
    title: ['Vue 3 如何实现液态玻璃效果？', 'How to add liquid glass to Vue 3'],
    summary: ['从两个色块和一个按钮开始，安装 LiquidGlass-Vue、引入样式，并用实时预览检查折射效果。', 'Install LiquidGlass-Vue, import its stylesheet and check refraction with a button over a patterned backdrop.'],
  },
  {
    slug: 'ios-liquid-glass',
    label: ['iOS 风格导航', 'iOS-style navigation'],
    title: ['在 Vue 中设计 iOS 风格的玻璃导航', 'iOS-style glass navigation in Vue'],
    summary: ['用 GlassTabBar 和 GlassTabBarPanel 组织底部导航，设置材质，保留切换页面前的输入。', 'Build a bottom navigation bar with GlassTabBar and GlassTabBarPanel. Choose a surface and keep drafts as users switch tabs.'],
  },
  {
    slug: 'glassmorphism-vs-liquid-glass',
    label: ['毛玻璃与液态玻璃', 'Blur vs. refraction'],
    title: ['CSS 毛玻璃与液态玻璃怎么选？', 'CSS frosted glass or WebGL refraction?'],
    summary: ['比较背景模糊、实时折射和降级效果，按可读性、交互需求和设备能力选择合适的实现。', 'Compare backdrop blur, live refraction and fallback rendering. Choose an approach for readable text and responsive controls.'],
  },
  {
    slug: 'webgl-refraction',
    label: ['WebGL2 折射原理', 'WebGL2 refraction'],
    title: ['WebGL2 如何折射页面背景？', 'How WebGL2 refracts a page backdrop'],
    summary: ['理解背景采样、纹理偏移和色散，排查滚动、视频或跨域图片在玻璃后方无法正常显示的问题。', 'Follow the path from a background snapshot to texture sampling and dispersion. Troubleshoot scrolling content, video and cross-origin images.'],
  },
  {
    slug: 'react-to-vue',
    label: ['从 React 迁移', 'Migrate from React'],
    title: ['从 React Liquid Glass 迁移到 Vue', 'Moving from React Liquid Glass to Vue'],
    summary: ['把受控值、变更回调和自定义选项映射到 Vue 的 v-model 和插槽，检查表单提交及材质差异。', 'Map controlled values, change callbacks and custom options to Vue models and slots. Check form submission and surface defaults.'],
  },
  {
    slug: 'mobile-performance',
    label: ['移动端性能', 'Mobile performance'],
    title: ['移动端性能与兼容性', 'Mobile performance and compatibility'],
    summary: ['看懂滑块拖动测试中的延迟和 GPU 耗时，了解如何检查真机、减少动态效果及无 WebGL2 的降级路径。', 'Interpret slider latency and GPU measurements, then test on real phones with reduced motion or without WebGL2.'],
  },
  {
    slug: 'faq',
    label: ['常见问题', 'FAQ'],
    title: ['LiquidGlass-Vue 常见问题', 'LiquidGlass-Vue FAQ'],
    summary: ['解答 Vue 版本、TypeScript、服务端渲染、样式引入、玻璃材质和浏览器兼容性问题。', 'Answers about Vue versions, TypeScript, server rendering, style imports, glass surfaces and browser support.'],
  },
] as const

export type GuideSlug = (typeof guides)[number]['slug']
