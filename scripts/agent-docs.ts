import { existsSync, readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import { name as packageName, peerDependencies } from '../package.json'
import { catalog, componentMarkdownPath } from '../src/site/catalog'
import { getComponentDocs } from '../src/site/component-docs'
import { formatExample } from '../src/site/example-code'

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

function indexMarkdown() {
  const lines = [
    '# LiquidGlass-Vue',
    '',
    `> A Vue 3 liquid glass component library with WebGL2 refraction and CSS fallbacks. The npm package is \`${packageName}\` and requires Vue \`${peerDependencies.vue}\`.`,
    '',
    `Install with \`npm install ${packageName}\`. Import named components from \`${packageName}\` and import \`${packageName}/style.css\` once in the app entry point.`,
    '',
    '## Coding agents',
    '',
    `- [LiquidGlass-Vue SKILL.md](${skillPath}): Instructions for installing the library, choosing components, and checking APIs against the installed version.`,
  ]
  for (const language of languages) {
    lines.push('', `## ${language.heading}`, '')
    for (const entry of catalog) {
      const label = language.english ? entry.component : `${entry.name} (${entry.component})`
      const description = language.translate(entry.description, entry.descriptionEn)
      lines.push(`- [${label}](${componentMarkdownPath(entry.slug, language.english)}): ${description}`)
    }
  }
  return lines.join('\n') + '\n'
}

function componentMarkdown(entry: Entry, language: (typeof languages)[number], docs: ReturnType<typeof getComponentDocs>) {
  const doc = docs[entry.slug]
  const lines = [
    `# ${entry.component}`,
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
    [skillPreviewPath, () => readFileSync(skillFile, 'utf8')],
  ])
  for (const language of languages) {
    const docs = getComponentDocs(language.translate)
    for (const entry of catalog) {
      const render = () => componentMarkdown(entry, language, docs)
      files.set(componentMarkdownPath(entry.slug, language.english), render)
      // Use a plain-text URL for browser previews and keep the Markdown URL in llms.txt.
      files.set(componentMarkdownPath(entry.slug, language.english, 'txt'), render)
    }
  }

  return {
    name: 'liquidglass-agent-docs',
    configureServer({ middlewares, config }) {
      middlewares.use((request, response, next) => {
        const path = request.url?.split('?')[0]
        if (!path?.startsWith(config.base) || (request.method !== 'GET' && request.method !== 'HEAD')) return next()
        const render = files.get(path.slice(config.base.length))
        if (!render) return next()
        response.setHeader('Content-Type', path.endsWith('.md') ? 'text/markdown; charset=utf-8' : 'text/plain; charset=utf-8')
        response.end(request.method === 'HEAD' ? undefined : render())
      })
    },
    generateBundle() {
      for (const [fileName, render] of files) {
        // Standalone previews must identify UTF-8 even if a static host omits the charset.
        const preview = fileName.endsWith('.txt') && fileName !== indexPath
        const content = render()
        this.emitFile({ type: 'asset', fileName, source: preview ? '\uFEFF' + content : content })
      }
    },
  }
}
