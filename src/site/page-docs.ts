import pages, { type Page } from 'virtual:component-pages'
import type { ComponentSlug } from './catalog'
import { locale } from './locale'

// The view and the router share one request when opening a section link.
const requests = new Map<string, Promise<Page>>()
export function loadPageDocs(slug: ComponentSlug, language = locale.value) {
  const key = slug + '-' + language
  let request = requests.get(key)
  if (!request) {
    request = pages[key]().then(module => module.default)
    requests.set(key, request)
  }
  return request
}
