import { existsSync, readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import { name as packageName, peerDependencies, homepage, version, license } from '../package.json'
import { catalog, categoryLabel, componentMarkdownPath } from '../src/site/catalog'
import { getComponentDocs } from '../src/site/component-docs'
import { formatExample } from '../src/site/example-code'
import { repositoryUrl } from '../src/site/repository'
import { guides } from '../src/site/guide-index'
import { sections } from '../src/site/guide-content'

type Entry = (typeof catalog)[number]

const indexPath = 'llms.txt'
const skillPath = 'skills/liquidglass-vue/SKILL.md'
const skillFile = new URL('../public/' + skillPath, import.meta.url)
const skillPreviewPath = 'skills/liquidglass-vue/SKILL.txt'
const exampleDirectory = new URL('../src/site/examples/', import.meta.url)
const languages = [
  {
    english: true, heading: 'Component documentation in English',
    usage: 'Usage', api: 'API reference', accessibility: 'Accessibility', example: 'Example',
    icons: 'The example uses `lucide-vue-next` for icons.',
    translate: (_chinese: string, english: string) => english,
  },
  {
    english: false, heading: '中文组件文档',
    usage: '用途', api: 'API 参考', accessibility: '可达性', example: '示例',
    icons: '图标示例使用 `lucide-vue-next`。',
    translate: (chinese: string, _english: string) => chinese,
  },
] as const

function agentPath(slug: string, english: boolean) {
  const key = slug === 'vue-liquid-glass' ? 'quickstart' : slug === 'mobile-performance' ? 'compatibility' : slug
  return (english ? 'agent/' : 'agent/zh-CN/') + key + '.md'
}

const pageUrl = (path: string, english: boolean) => new URL((english ? '/en' : '') + path, homepage).href

function manifest() {
  return JSON.stringify({
    name: 'LiquidGlass-Vue', package: packageName, version, license, homepage, repository: repositoryUrl,
    framework: 'Vue 3', peerDependencies, rendering: ['WebGL2', 'CSS fallback'],
    install: 'npm install ' + packageName, stylesheet: packageName + '/style.css',
    components: catalog.map(entry => ({
      name: entry.component, slug: entry.slug, category: categoryLabel(entry.category, true),
      description: entry.descriptionEn, descriptionZh: entry.description,
      docs: homepage + componentMarkdownPath(entry.slug, true),
      docsZh: homepage + componentMarkdownPath(entry.slug, false),
      demo: pageUrl('/components/' + entry.slug, true), demoZh: pageUrl('/components/' + entry.slug, false),
    })),
    guides: guides.map(({ slug, title }) => ({
      title: title[1], titleZh: title[0], docs: homepage + agentPath(slug, true),
      docsZh: homepage + agentPath(slug, false), url: pageUrl('/guide/' + slug, true), urlZh: pageUrl('/guide/' + slug, false),
    })),
  }, null, 2) + '\n'
}

function guideMarkdown(guide: (typeof guides)[number], english: boolean) {
  const i = english ? 1 : 0
  const lines = ['# ' + guide.title[i], '', guide.summary[i], '', pageUrl('/guide/' + guide.slug, english)]
  for (const section of sections(guide.slug, english)) {
    lines.push('', '## ' + section.title, '', section.body)
    if (section.code) {
      const language = section.code.startsWith('npm ') ? 'sh' : section.code.startsWith('import ') ? 'ts' : 'vue'
      lines.push('', '```' + language, section.code, '```')
    }
    if (section.action) lines.push('', '[' + section.action[1] + '](' + pageUrl(section.action[0], english) + ')')
  }
  if (guide.slug === 'mobile-performance') lines.push('', repositoryUrl + '/tree/v0.10.0/perf/results/slider-gpu-20261228')
  return lines.join('\n') + '\n'
}

function indexMarkdown() {
  const lines = [
    '# LiquidGlass-Vue',
    '',
    `> A Vue 3 liquid glass component library with WebGL2 refraction and CSS fallbacks. The npm package is \`${packageName}\` and requires Vue \`${peerDependencies.vue}\`.`,
    '',
    `Install with \`npm install ${packageName}\`. Import named components from \`${packageName}\` and import \`${packageName}/style.css\` once in the app entry point.`,
    '',
    `LiquidGlass-Vue v${version} · [GitHub](${repositoryUrl}) · [npm](https://www.npmjs.com/package/${packageName}) · ${license}`,
    '',
    '## Coding agents',
    '',
    `- [Machine-readable index](${homepage}agent/index.json)`,
    `- [Complete bilingual reference](${homepage}llms-full.txt)`,
    '',
    `- [LiquidGlass-Vue SKILL.md](${homepage}${skillPath}): Instructions for installing the library, choosing components, and checking APIs against the installed version.`,
  ]
  for (const language of languages) {
    const i = language.english ? 1 : 0
    lines.push('', language.english ? '## Technical guides' : '## 技术指南', '')
    for (const guide of guides) {
      lines.push(`- [${guide.title[i]}](${homepage}${agentPath(guide.slug, language.english)}): ${guide.summary[i]}`)
    }
    lines.push('', `## ${language.heading}`, '')
    for (const entry of catalog) {
      const label = language.english ? entry.component : `${entry.name} (${entry.component})`
      const description = language.translate(entry.description, entry.descriptionEn)
      lines.push(`- [${label}](${homepage}${componentMarkdownPath(entry.slug, language.english)}): ${description}`)
    }
  }
  return lines.join('\n') + '\n'
}

function componentMarkdown(entry: Entry, language: (typeof languages)[number], docs: ReturnType<typeof getComponentDocs>) {
  const doc = docs[entry.slug]
  const lines = [
    `# ${entry.component}`,
    '',
    `LiquidGlass-Vue v${version} · ${pageUrl('/components/' + entry.slug, language.english)}`,
    '',
    language.translate(entry.description, entry.descriptionEn),
    '',
    `## ${language.usage}`,
    '',
    doc.use,
    '',
    `## ${language.api}`,
    '',
    ...doc.api.map(([name, type, description]) => `- \`${name}\` (\`${type}\`). ${description}`),
    '',
    `## ${language.accessibility}`,
    '',
    ...doc.accessibility.map(note => `- ${note}`),
  ]
  const primary = new URL(`${entry.slug}.vue`, exampleDirectory)
  const variant = new URL(`${entry.slug}-variants.vue`, exampleDirectory)
  const examples = [{ source: primary, title: language.example }]
  if (entry.slug === 'menu') examples.push({
    source: new URL('menu-sides.vue', exampleDirectory),
    title: language.translate('从四个方向展开', 'Open on any side'),
  })
  if ('example' in doc && existsSync(variant)) examples.push({ source: variant, title: doc.example })
  if (entry.slug === 'slider') examples.push({
    source: new URL('slider-counter.vue', exampleDirectory),
    title: language.translate('独立数字滚轮', 'Standalone number reel'),
  })
  if (entry.slug === 'select' || entry.slug === 'search') examples.push({
    source: new URL(entry.slug + '-sizes.vue', exampleDirectory),
    title: language.translate('小、中、大三种尺寸', 'Small, medium and large sizes'),
  })
  if (entry.slug === 'select') examples.push({
    source: new URL('select-uncontrolled.vue', exampleDirectory),
    title: language.translate('不绑定 v-model，重置时恢复默认选项', 'Reset to a default option without v-model'),
  })
  if (entry.slug === 'menu') examples.push({
    source: new URL('menu-toolbar.vue', exampleDirectory),
    title: language.translate('从按钮组展开', 'Open from a button group'),
  })

  for (const { source, title } of examples) {
    const code = formatExample(readFileSync(source, 'utf8'), language.english)
    lines.push('', `## ${title}`, '')
    if (code.includes('lucide-vue-next')) lines.push(language.icons, '')
    lines.push('```vue', code, '```')
  }
  return lines.join('\n') + '\n'
}

export function agentDocs(): Plugin {
  const files = new Map<string, () => string>([
    [indexPath, indexMarkdown],
    ['agent/index.json', manifest],
    [skillPreviewPath, () => readFileSync(skillFile, 'utf8')],
  ])
  for (const language of languages) {
    for (const guide of guides) {
      files.set(agentPath(guide.slug, language.english), () => guideMarkdown(guide, language.english))
    }
    const docs = getComponentDocs(language.translate)
    for (const entry of catalog) {
      const render = () => componentMarkdown(entry, language, docs)
      files.set(componentMarkdownPath(entry.slug, language.english), render)
      // Use a plain-text URL for browser previews and keep the Markdown URL in llms.txt.
      files.set(componentMarkdownPath(entry.slug, language.english, 'txt'), render)
    }
  }

  files.set('llms-full.txt', () => [indexMarkdown(), ...Array.from(files)
    .filter(([path]) => path.endsWith('.md')).map(([, render]) => render())].join('\n---\n\n'))

  return {
    name: 'liquidglass-agent-docs',
    configureServer({ middlewares, config }) {
      middlewares.use((request, response, next) => {
        const path = request.url?.split('?')[0]
        if (!path?.startsWith(config.base) || (request.method !== 'GET' && request.method !== 'HEAD')) return next()
        const render = files.get(path.slice(config.base.length))
        if (!render) return next()
        response.setHeader('Content-Type', path.endsWith('.json') ? 'application/json; charset=utf-8' : path.endsWith('.md') ? 'text/markdown; charset=utf-8' : 'text/plain; charset=utf-8')
        response.end(request.method === 'HEAD' ? undefined : render())
      })
    },
    generateBundle() {
      for (const [fileName, render] of files) {
        // Standalone previews must identify UTF-8 even if a static host omits the charset.
        const preview = fileName.endsWith('.txt') && (fileName.startsWith('agent/') || fileName === skillPreviewPath)
        const content = render()
        this.emitFile({ type: 'asset', fileName, source: preview ? '\uFEFF' + content : content })
      }
    },
  }
}
