import { name as packageName } from '../../package.json'

// Only the website opts into hybrid. Standalone demos also include their surface in copied code.
export const DEMO_SURFACE = 'hybrid'

// Inline the chosen labels so copied examples only need the published package.
const localizedText = /\bt\(\s*('(?:\\.|[^'\\])*')\s*,\s*('(?:\\.|[^'\\])*')\s*\)/g

export function formatExample(source: string, english: boolean) {
  return source.replace(/\r\n/g, '\n')
    .replace("import { t } from '../locale'\n", '')
    .replace(localizedText, (_match, chinese: string, englishText: string) => english ? englishText : chinese)
    .replace("from '../../components'", `from '${packageName}'\nimport '${packageName}/style.css'`)
    .trim()
}
