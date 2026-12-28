declare module 'virtual:component-pages' {
  export type Page = import('./component-docs').ComponentDoc & {
    updates: { key: number; date: string; version: string; title: string; description: string }[]
  }
  const pages: Record<string, () => Promise<{ default: Page }>>
  export default pages
}

declare module 'virtual:component-highlights' {
  const snippets: Record<string, import('./syntax-highlight').HighlightedToken[]>
  export default snippets
}
