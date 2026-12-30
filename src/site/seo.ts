import { homepage, name, version } from '../../package.json'
import { catalog } from './catalog'
import { guides } from './guide-index'
import { languageOf, pagePath, sitePath } from './locale'
import { repositoryUrl } from './repository'

const pages: Record<string, [string, string, string, string]> = {
  '/': ['Vue 3 液态玻璃 UI 组件库', 'Liquid Glass UI components for Vue 3',
    'LiquidGlass-Vue 是开源 Vue 3 液态玻璃组件库，使用 WebGL2 实现背景折射、色散和弹性交互。浏览组件演示、TypeScript 示例和 CSS 降级说明。',
    'Explore LiquidGlass-Vue, an open-source Vue 3 library with WebGL2 refraction, dispersion and spring motion. Try the demos and copy TypeScript examples with CSS fallbacks.'],
  '/components': ['Vue 3 液态玻璃组件目录', 'Vue 3 Liquid Glass component catalog',
    '按操作、展示、表单和反馈查找液态玻璃组件。预览按钮、卡片、输入框和弹窗，查看参数、事件与示例代码。',
    'Find Vue buttons, cards, form controls, dialogs and navigation by category. Try live previews and open each API reference and example.'],
  '/guide': ['安装和使用 Vue 3 液态玻璃组件', 'Install LiquidGlass-Vue in a Vue 3 app',
    `在 Vue 3.5 项目中安装 ${name}，引入全局样式，按需导入 GlassButton 并确认首个玻璃按钮能正常显示。`,
    `Install ${name} with Vue 3.5, load the stylesheet and import GlassButton. Follow a complete single-file component example.`],
  '/guide/introduction': ['LiquidGlass-Vue 简介与设计原理', 'How LiquidGlass-Vue works',
    '了解 LiquidGlass-Vue 的 WebGL2 玻璃效果、Vue 移植来源、组件类型及开源许可，选择适合界面的控件。',
    'Learn about the WebGL2 engine, the original React project, the Vue port and the controls available for your interface.'],
  '/guide/ai': ['使用 AI 编程助手接入 Vue 液态玻璃组件', 'Use LiquidGlass-Vue with coding agents',
    '给 Codex、Claude Code 等编程助手提供组件索引、SKILL.md 和可复制的提示词，核对真实导出、样式与示例。',
    'Use the component manifest, Markdown reference, SKILL.md and a starter prompt to help Codex or Claude Code import the right Vue components.'],
  '/guide/changelog': ['版本更新与组件变更记录', 'Releases and component changes',
    `查看 LiquidGlass-Vue v${version} 和历史版本的新增功能、交互变化、修复及对应组件示例。`,
    `Review LiquidGlass-Vue v${version} and earlier versions, with feature notes, fixes and links to updated components.`],
  '/playground': ['液态玻璃实验室与 Vue 代码生成', 'Liquid Glass playground for Vue',
    '在实时预览中比较材质、模糊和折射效果，调整玻璃外观并复制对应的 Vue 代码。',
    'Compare glass surfaces, blur and refraction in a live preview. Tune the optics and copy the generated Vue code.'],
  '/perf': ['Vue 液态玻璃 WebGL2 性能测试', 'WebGL2 performance tests for Vue glass controls',
    '查看液态玻璃组件的交互测试、设备模拟环境和测量方法，区分首次绘制、帧间隔与纹理上传成本。',
    'Inspect interaction tests, device emulation and measurement methods for Vue glass components, including frame intervals and texture uploads.'],
}

export function pageHead(urlPath: string) {
  const lang = languageOf(urlPath)
  const path = pagePath(urlPath)
  const i = lang === 'en' ? 1 : 0
  const entry = catalog.find(item => '/components/' + item.slug === path)
  const guide = guides.find(item => '/guide/' + item.slug === path)
  const info = pages[path]
  const label = entry ? (i ? `${entry.component} · Vue 3 Liquid Glass ${entry.englishName}` : `${entry.component} · Vue 3 ${entry.name}`)
    : guide?.title[i] ?? info?.[i]
  const title = label ? label + ' | LiquidGlass-Vue' : 'LiquidGlass-Vue'
  const description = entry ? (i ? `${entry.component} for Vue 3. ${entry.descriptionEn} See props, examples and accessibility notes.`
    : `${entry.component} · Vue 3 ${entry.name}。${entry.description}查看交互示例、API 和无障碍说明。`)
    : guide?.summary[i] ?? info?.[i + 2] ?? title
  const absolute = (route: string) => new URL(route, homepage).href
  const zh = absolute(path)
  const en = absolute(sitePath(path, 'en'))
  const canonical = i ? en : zh
  const image = absolute('/social/home-' + lang + '.jpg')
  const meta = {
    description, 'og:title': title, 'og:description': description, 'og:url': canonical,
    'og:type': guide ? 'article' : 'website', 'og:site_name': 'LiquidGlass-Vue', 'og:image': image,
    'og:locale': i ? 'en_US' : 'zh_CN', 'og:locale:alternate': i ? 'zh_CN' : 'en_US',
    'twitter:card': 'summary_large_image', 'twitter:title': title, 'twitter:description': description, 'twitter:image': image,
  }
  const alternate = { 'zh-CN': zh, en, 'x-default': zh }
  const tags: Array<{ tag: 'link' | 'meta'; attrs: Record<string, string> }> = [
    { tag: 'link', attrs: { rel: 'canonical', href: canonical } },
  ]
  for (const [hreflang, href] of Object.entries(alternate)) tags.push({ tag: 'link', attrs: { rel: 'alternate', hreflang, href } })
  for (const [key, content] of Object.entries(meta)) tags.push({
    tag: 'meta', attrs: { [key.startsWith('og:') ? 'property' : 'name']: key, content },
  })
  if (!label) tags.push({ tag: 'meta', attrs: { name: 'robots', content: 'noindex' } })
  const project = homepage + '#project'
  const structured = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareSourceCode', '@id': project, name: 'LiquidGlass-Vue', identifier: name,
        url: homepage, description: pages['/'][i + 2], version, codeRepository: repositoryUrl,
        programmingLanguage: 'TypeScript', runtimePlatform: 'Vue 3', license: repositoryUrl + '/blob/main/LICENSE',
        sameAs: [repositoryUrl, 'https://www.npmjs.com/package/' + name],
      },
      {
        '@type': guide ? 'TechArticle' : 'WebPage', '@id': canonical + '#page', url: canonical,
        name: title, headline: title, description, inLanguage: lang, about: { '@id': project },
        ...(entry && { mainEntity: { '@type': 'DefinedTerm', name: entry.component, description: i ? entry.descriptionEn : entry.description } }),
      },
    ],
  }).replaceAll('<', '\\u003c')
  return { lang, title, canonical, tags, structured }
}

export function updateHead(path: string) {
  const { lang, title, tags, structured } = pageHead(path)
  document.documentElement.lang = lang
  document.title = title
  document.head.querySelectorAll('[data-seo]').forEach(node => node.remove())
  for (const { tag, attrs } of tags) {
    const node = document.createElement(tag)
    node.setAttribute('data-seo', '')
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
    document.head.appendChild(node)
  }
  const script = document.createElement('script')
  script.setAttribute('data-seo', '')
  script.type = 'application/ld+json'
  script.textContent = structured
  document.head.appendChild(script)
}
