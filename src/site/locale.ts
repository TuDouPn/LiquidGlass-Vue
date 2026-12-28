import { ref } from 'vue'

export type SiteLocale = 'zh-CN' | 'en'

// Shared links and reloads always open in the language of the URL.
export function languageOf(path: string): SiteLocale {
  return /^\/en(?:\/|$)/.test(path) ? 'en' : 'zh-CN'
}

export function pagePath(path: string) {
  return path.replace(/^\/en(?=\/|$)/, '').replace(/\/+$/, '') || '/'
}

export const locale = ref<SiteLocale>(import.meta.env.SSR ? 'zh-CN' : languageOf(location.pathname))

export function sitePath(path: string, language = locale.value) {
  return language === 'en' ? '/en' + path : path
}

export function t(chinese: string, english: string) {
  return locale.value === 'en' ? english : chinese
}
