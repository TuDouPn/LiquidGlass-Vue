import { name as packageName } from '../../package.json'
import type { catalog } from './catalog'

// Shared by the build-time highlighter and the live component pages.
export const installCommands = {
  pnpm: `pnpm add ${packageName}`,
  npm: `npm install ${packageName}`,
  yarn: `yarn add ${packageName}`,
  bun: `bun add ${packageName}`,
}

export function componentImport(entry: (typeof catalog)[number]) {
  const names = entry.slug === 'sweep' ? 'sweepPage, sweepFrom'
    : entry.slug === 'toast' ? 'GlassToaster, toast'
    : entry.slug === 'menu' ? 'GlassMenu, GlassMenuTrigger, GlassMenuContent, GlassMenuItem'
    : entry.slug === 'radio' ? 'GlassRadioGroup, GlassRadio'
    : entry.component
  return `import { ${names} } from '${packageName}'\nimport '${packageName}/style.css'`
}
