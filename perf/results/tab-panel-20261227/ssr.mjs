import assert from 'node:assert/strict'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { GlassTabBar, GlassTabBarPanel } from '../../../dist-lib/liquidglass-vue.js'

const items = ['A', 'B', 'C'].map((value, i) => ({ value, label: value, disabled: !i }))
const bar = props => h(GlassTabBar, { items, ...props }, {
  default: () => items.map(({ value }) => h(GlassTabBarPanel, { value, keepMounted: value !== 'A' },
    ({ active }) => value + (active ? '-active' : '-hidden'))),
})
const html = await renderToString(createSSRApp({
  render: () => [
    bar({}), bar({ defaultValue: 'C' }), bar({ modelValue: null, defaultValue: 'B' }),
    h(GlassTabBar, { id: 'legacy', class: 'example', items, modelValue: 'C' }),
  ],
}))
const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1])
assert.equal(ids.length, new Set(ids).size)
const links = [...html.matchAll(/aria-(?:controls|labelledby)="([^"]+)"/g)]
assert.equal(links.length, 18)
for (const [, id] of links) assert.ok(ids.includes(id))
assert.equal(html.match(/role="tabpanel"/g)?.length, 9)
assert.equal(html.match(/aria-selected="true"/g)?.length, 2)
assert.equal(html.match(/aria-current="page"/g)?.length, 1)
assert.match(html, /<nav[^>]*id="legacy"[^>]*example/)
assert.equal(html.match(/B-active/g)?.length, 1)
assert.equal(html.match(/C-active/g)?.length, 1)
assert.equal(html.match(/B-hidden/g)?.length, 2)
assert.ok(!html.includes('A-hidden'))
console.log('SSR, IDs, slot state, disabled default, controlled null and legacy attributes OK')
