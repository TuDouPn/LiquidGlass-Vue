import { defineAsyncComponent, type Component } from 'vue'
import { formatExample } from './example-code'
import { locale } from './locale'

const previews = import.meta.glob<Component>('./examples/*.vue', { import: 'default' })
const sources = import.meta.glob<string>('./examples/*.vue', { query: '?raw', import: 'default', eager: true })

export const componentExamples = Object.fromEntries(Object.entries(previews).map(([path, load]) => [
  path.slice('./examples/'.length, -'.vue'.length),
  {
    view: defineAsyncComponent(path === './examples/swipe-list.vue' ? () => import('./SwipeListPreview.vue') : load),
    get code() {
      return formatExample(sources[path], locale.value === 'en')
    },
  },
]))
