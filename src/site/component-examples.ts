import { defineAsyncComponent, type Component } from 'vue'

const previews = import.meta.glob<Component>('./examples/*.vue', { import: 'default' })
const sources = import.meta.glob<string>('./examples/*.vue', { query: '?raw', import: 'default' })

// Register individual examples rather than every variant on a component page.
const surfaceExamples = new Set([
  'button', 'action-button', 'tab-bar', 'tabs', 'thinking-orbs', 'slide-to-confirm',
  'swipe-list', 'card', 'carousel', 'select', 'button-group', 'dropdown-menu',
  'popover', 'menu', 'search', 'input', 'sheet', 'accordion', 'toast',
  'select-variants', 'select-uncontrolled', 'input-variants', 'button-group-variants', 'swipe-list-variants', 'tab-bar-variants',
])

export const componentExamples = Object.fromEntries(Object.entries(previews).map(([path, load]) => {
  const name = path.slice('./examples/'.length, -'.vue'.length)
  return [name, {
    hasSurface: surfaceExamples.has(name),
    view: defineAsyncComponent(load),
    loadSource: sources[path],
  }] as const
}))
