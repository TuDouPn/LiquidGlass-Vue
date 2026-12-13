import { renderTargets } from '../../render-target'

type Anchor = { canvas: HTMLCanvasElement; visible: boolean; dpr: number; devW: number; devH: number }
type Placement = { left: number; top: number; width: number; height: number }
export type ControlLayout<T> = { host: HTMLElement; members: Map<T, Placement>; w: number; h: number }

// Moving a canvas across a clip, a transform or an opacity boundary would
// change its appearance. Keep the local path in those cases.
function compatible(node: HTMLElement) {
  const style = getComputedStyle(node)
  return style.visibility === 'visible' && style.opacity === '1' && style.transform === 'none'
    && (!style.translate || style.translate === 'none') && (!style.scale || style.scale === 'none')
    && (!style.rotate || style.rotate === 'none') && style.filter === 'none'
    && style.clipPath === 'none' && style.mixBlendMode === 'normal'
    && style.overflow === 'visible' && style.position !== 'fixed' && style.position !== 'sticky'
    && !style.contain.includes('paint')
}

/**
 * A single transparent WebGL drawing buffer at the nearest common container.
 * The original canvases remain in flow as layout anchors and local fallbacks.
 * Coordinates stay in the scroll container, so page scrolling costs no JS.
 */
export function controlStage<T extends Anchor>(output: HTMLCanvasElement, wake: () => void) {
  let current: ControlLayout<T> | undefined
  let reflow = true
  const watched = new Set<HTMLElement>()
  const previous = new Map<T, string>()
  const invalidate = () => { reflow = true; wake() }
  const resize = new ResizeObserver(invalidate)
  const observer = new MutationObserver(records => {
    if (records.some(r => r.type === 'childList' || watched.has(r.target as HTMLElement))) invalidate()
  })
  function close() {
    observer.disconnect()
    resize.disconnect()
    watched.clear()
    output.remove()
    renderTargets.delete(output)
    for (const [v, visibility] of previous) v.canvas.style.visibility = visibility
    previous.clear()
    current = undefined
  }
  const layout = (items: T[]): ControlLayout<T> | undefined => {
    if (items.length < 2 || items.length > 24) return
    let host = items[0].canvas.parentElement
    for (const v of items) {
      if (!v.canvas.isConnected || !v.devW || !v.devH) return
      while (host && !host.contains(v.canvas)) host = host.parentElement
    }
    if (!host || host === document.body || host === document.documentElement || host.closest('.lg-mount')) return
    const { dpr } = items[0]
    const members = new Map<T, Placement>()
    const ancestors = new Set<HTMLElement>()
    const hits: DOMRect[] = []
    let x = Infinity, y = Infinity, right = -Infinity, bottom = -Infinity
    let area = 0
    for (const v of items) {
      const parent = v.canvas.parentElement!
      for (let el: HTMLElement | null = parent; el && el !== host; el = el.parentElement) {
        if (ancestors.has(el)) break
        if (!compatible(el) || el.matches('[data-glass-host],[data-glass-panel],[role=tabpanel],.lg-mount')) return
        ancestors.add(el)
      }
      const hit = parent.getBoundingClientRect()
      if (hits.some(b => b.right > hit.left && b.left < hit.right && b.top < hit.bottom && b.bottom > hit.top)) return
      hits.push(hit)
      const r = v.canvas.getBoundingClientRect()
      if (!r.width || !r.height || Math.abs(r.width * dpr - v.devW) > 1 || Math.abs(r.height * dpr - v.devH) > 1) return
      x = Math.min(x, r.left)
      y = Math.min(y, r.top)
      right = Math.max(right, r.right)
      bottom = Math.max(bottom, r.bottom)
      area += v.devW * v.devH
      members.set(v, { left: r.left, top: r.top, width: v.devW, height: v.devH })
    }
    const w = Math.ceil((right - x) * dpr), h = Math.ceil((bottom - y) * dpr)
    if (Math.max(w, h) > 4096 || w * h > Math.min(1024 * 1024, area * 5)) return
    if (output.parentElement !== host) {
      output.setAttribute('aria-hidden', 'true')
      output.dataset.glassControlStage = ''
      output.style.cssText = 'position:absolute;pointer-events:none;max-width:none;left:0;top:0;width:0;height:0;contain:paint'
      host.appendChild(output)
      renderTargets.add(output)
    }
    // An absolute child can escape a static scrolling ancestor. In that
    // case its anchors would scroll without the WebGL pixels.
    const container = output.offsetParent
    for (let el: HTMLElement | null = host; el && el !== container && el !== document.body; el = el.parentElement) {
      if (getComputedStyle(el).overflow !== 'visible') return
      ancestors.add(el)
    }
    const origin = output.getBoundingClientRect()
    const left = x - origin.left + parseFloat(output.style.left)
    const top = y - origin.top + parseFloat(output.style.top)
    for (const box of members.values()) {
      box.left = Math.round((box.left - x) * dpr)
      box.top = Math.round((box.top - y) * dpr)
    }
    for (const [v, visibility] of previous) {
      if (members.has(v)) continue
      v.canvas.style.visibility = visibility
      previous.delete(v)
    }
    for (const v of items) if (!previous.has(v)) {
      previous.set(v, v.canvas.style.visibility)
      v.canvas.style.visibility = 'hidden'
    }
    output.style.left = left + 'px'
    output.style.top = top + 'px'
    output.style.width = w / dpr + 'px'
    output.style.height = h / dpr + 'px'
    observer.disconnect()
    ancestors.add(host)
    if (container instanceof HTMLElement && container !== document.body) ancestors.add(container)
    for (const el of watched) if (!ancestors.has(el)) {
      resize.unobserve(el)
      watched.delete(el)
    }
    for (const el of ancestors) if (!watched.has(el)) {
      resize.observe(el)
      watched.add(el)
    }
    const attributeFilter = ['class', 'style', 'disabled', 'hidden']
    observer.observe(host, { subtree: true, attributes: true, attributeFilter, childList: true })
    for (const el of ancestors) if (el !== host && !host.contains(el)) {
      observer.observe(el, { attributes: true, attributeFilter, childList: true })
    }
    return { host, members, w, h }
  }
  return {
    invalidate, close,
    get needsLayout() { return reflow || (current && !current.host.isConnected) },
    mark() { reflow = true },
    get active() { return current },
    update(items: T[]) {
      reflow = false
      const prev = current
      const next = layout(items)
      if (!next) {
        if (prev || output.parentElement) close()
        return !!prev
      }
      current = next
      return !prev || prev.w !== next.w || prev.h !== next.h ||
        prev.members.size !== next.members.size || items.some(v => {
          const a = prev.members.get(v), b = next.members.get(v)!
          return !a || a.left !== b.left || a.top !== b.top || a.width !== b.width || a.height !== b.height
        })
    },
  }
}
