// A short scroll away and back should reuse the existing picture. Deadlines
// are inserted in order, so an engine needs only one timer, even for a list.
const GRACE_MS = 2000

export function offscreenQueue<T>(release: (item: T) => void) {
  const due = new Map<T, number>()
  let timer = 0
  function flush() {
    timer = 0
    const now = performance.now()
    for (const [item, deadline] of due) {
      if (deadline > now) {
        timer = window.setTimeout(flush, Math.ceil(deadline - now))
        break
      }
      due.delete(item)
      release(item)
    }
  }
  return {
    defer(item: T) {
      if (due.has(item)) return
      due.set(item, performance.now() + GRACE_MS)
      if (!timer) timer = window.setTimeout(flush, GRACE_MS)
    },
    cancel(item: T) {
      if (due.size && due.delete(item) && !due.size) {
        clearTimeout(timer)
        timer = 0
      }
    },
    clear() {
      clearTimeout(timer)
      timer = 0
      due.clear()
    },
  }
}

/** Off-DOM snapshots get storage only when the painter knows their size. */
export function emptyCanvas() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 0
  return canvas
}
