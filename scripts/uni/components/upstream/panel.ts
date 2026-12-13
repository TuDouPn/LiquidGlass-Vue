// Opacity-hidden panels still intersect the viewport. Observe visibility attributes
// per retained panel, without walking DOM ancestors on animation frames.
type Listener = (hidden: boolean) => void
const panels = new WeakMap<Element, { observer: MutationObserver; listeners: Set<Listener> }>()

export function watchGlassPanel(canvas: HTMLCanvasElement, listener: Listener) {
  const panel = canvas.closest('[role="tabpanel"], [data-glass-panel]')
  if (!panel) return
  const isHidden = () => panel.hasAttribute('inert') || panel.hasAttribute('hidden') || panel.getAttribute('aria-hidden') === 'true'
  let group = panels.get(panel)
  if (!group) {
    const listeners = new Set<Listener>()
    const observer = new MutationObserver(() => {
      const hidden = isHidden()
      for (const notify of listeners) notify(hidden)
    })
    observer.observe(panel, { attributeFilter: ['inert', 'hidden', 'aria-hidden'] })
    panels.set(panel, group = { observer, listeners })
  }
  const { observer, listeners } = group
  listeners.add(listener)
  if (isHidden()) listener(true)
  return () => {
    listeners.delete(listener)
    if (!listeners.size) {
      observer.disconnect()
      panels.delete(panel)
    }
  }
}
