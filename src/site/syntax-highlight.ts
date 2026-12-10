import { createHighlighterCore, type ThemedToken } from '@shikijs/core'
import { createJavaScriptRegexEngine } from '@shikijs/engine-javascript'
import dark from '@shikijs/themes/github-dark'
import light from '@shikijs/themes/github-light'

export type CodeLanguage = 'vue' | 'typescript' | 'shellscript'
export type HighlightedToken = Pick<ThemedToken, 'content' | 'htmlStyle'>

const grammars = {
  shellscript: () => import('@shikijs/langs/shellscript'),
  typescript: () => import('@shikijs/langs/typescript'),
  vue: () => import('@shikijs/langs/vue'),
}
const loadedGrammars: Partial<Record<CodeLanguage, Promise<void>>> = {}
const highlighter = createHighlighterCore({
  langs: [],
  themes: [light, dark],
  engine: createJavaScriptRegexEngine(),
})

export async function highlightSnippet(code: string, language: CodeLanguage): Promise<HighlightedToken[]> {
  const shiki = await highlighter
  await (loadedGrammars[language] ??= shiki.loadLanguage(grammars[language]()))
  const { tokens } = shiki.codeToTokens(code, {
    lang: language,
    themes: { light: 'github-light', dark: 'github-dark' },
    defaultColor: false,
  })
  return tokens.flatMap((line, index) => index === 0 ? line : [{ content: '\n' }, ...line])
}
