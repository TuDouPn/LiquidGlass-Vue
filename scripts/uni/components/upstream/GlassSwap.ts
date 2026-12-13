/* Liquid Glass UI, MIT. Vue slot handling for the original GlassSwap animation. */
import { Comment, defineComponent, Fragment, h, isVNode, Text, type PropType, type VNodeChild } from 'vue'

function parts(nodes: VNodeChild): VNodeChild {
  if (Array.isArray(nodes)) {
    const items = nodes.flatMap(node => {
      const item = parts(node)
      return Array.isArray(item) ? item : item == null || item === false ? [] : [item]
    })
    return items.length === 1 ? items[0] : items
  }
  if (!isVNode(nodes)) return nodes
  if (nodes.type === Text) return String(nodes.children ?? '')
  if (nodes.type === Comment) return null
  if (nodes.type === Fragment) return parts(nodes.children as VNodeChild)
  return nodes
}

function sameLook(a: VNodeChild, b: VNodeChild): boolean {
  if (Object.is(a, b)) return true
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, i) => sameLook(item, b[i]))
  if (!isVNode(a) || !isVNode(b) || a.type !== b.type || a.key !== b.key) return false
  const left = a.props ?? {}
  const right = b.props ?? {}
  for (const key of new Set([...Object.keys(left), ...Object.keys(right)])) {
    const x = left[key]
    const y = right[key]
    if (key === 'icon') {
      if (!sameLook(x, y)) return false
    } else if ((x === null || typeof x !== 'object') && (y === null || typeof y !== 'object')) {
      if (!Object.is(x, y) && !(typeof x === 'function' && typeof y === 'function')) return false
    }
  }
  if (typeof a.children === 'string' || typeof b.children === 'string') return a.children === b.children
  if (Array.isArray(a.children) && Array.isArray(b.children)) return sameLook(a.children, b.children)
  return true
}

const GlassSwap = defineComponent({
  name: 'GlassSwap',
  props: { content: null as unknown as PropType<VNodeChild> },
  setup(props, { slots }) {
    let shown: VNodeChild
    let turn = 0
    let initialized = false
    return (): VNodeChild => {
      const content = parts(props.content ?? slots.default?.())
      if (Array.isArray(content)) return content.map((child, i) => h(GlassSwap, { key: i, content: child }))
      if (initialized && !sameLook(shown, content)) turn++
      initialized = true
      shown = content
      if (!turn || content == null || typeof content === 'boolean') return content
      if (typeof content === 'string' || typeof content === 'number') {
        const text = String(content)
        return [
          h('span', { key: turn, 'aria-hidden': true },
            Array.from(text, (char, i) => h('span', { key: i, 'data-glass-letter': '', style: { '--glass-c': i } }, char))),
          h('span', { class: 'sr-only' }, text),
        ]
      }
      return h('span', { key: turn, 'data-glass-in': '', style: { display: 'inline-flex' } }, [content])
    }
  },
})

export default GlassSwap
