// Both WebGL pipelines run in the same WebView. Advance input first and
// share the remaining JS budget, even when their wake events arrive in
// reverse order. Do not delay native gestures or business callbacks.
type Job = (time: number) => void
const jobs = new Map<Job, () => boolean>()
let pending = 0
let deadline = Infinity
let last = 0
let period = 1000 / 60
let index = 0
// Share read-only geometry for this rendering pass only. The next pass
// must see scrolling, compositor transforms or an updated slide slot.
export function frameNumber() {
  return deadline === Infinity ? -1 : index
}
let forced = false
let pressure = 0
// Only optional decorative effects and auxiliary samples slow down when
// the measured JS work is consistently too expensive for this display.
export function secondaryInterval() {
  return pressure >= 3 ? 50 : 1000 / 30
}
const waiting = new WeakMap<object, number>()

// One visibility gate per renderer. Keep the final jobs queued while the
// WebView is paused. Do not lose a pending confirmation or spring endpoint.
let attached = false
let paused = false
let awake = true
const listeners = new Set<(active: boolean) => void>()
function syncActivity() {
  const active = !paused && !document.hidden
  if (active === awake) return
  awake = active
  if (!awake && pending) {
    cancelAnimationFrame(pending)
    pending = 0
  }
  if (awake && jobs.size && !pending) pending = requestAnimationFrame(deliver)
  for (const fn of listeners) fn(awake)
}
function attachActivity() {
  if (attached) return
  attached = true
  document.addEventListener('visibilitychange', syncActivity)
  document.addEventListener('pause', () => { paused = true; syncActivity() })
  document.addEventListener('resume', () => { paused = false; syncActivity() })
  syncActivity()
}
export function watchActivity(fn: (active: boolean) => void) {
  attachActivity()
  listeners.add(fn)
  fn(awake)
  return () => { listeners.delete(fn) }
}

export function queueFrame(job: Job, interactive: () => boolean) {
  attachActivity()
  jobs.set(job, interactive)
  if (awake && !pending) pending = requestAnimationFrame(deliver)
  return pending || -1
}

function deliver(now: number) {
  pending = 0
  // Missed frames are not evidence of a slower display. Use fast adjacent
  // callbacks to detect high refresh and reset after a long idle interval.
  const delta = now - last
  if (delta > 1000) {
    period = 1000 / 60
    pressure = 0
  }
  if (delta >= 6 && delta < period) period = Math.max(1000 / 120, delta)
  last = now
  index++
  forced = false
  deadline = performance.now() + period * 0.72
  const batch = [...jobs]
  jobs.clear()
  if (batch.length === 2 && !batch[0][1]() && batch[1][1]()) batch.reverse()
  try {
    for (const [job] of batch) {
      try { job(now) } catch (error) {
        // An error in one renderer must not stop the other renderer.
        queueMicrotask(() => { throw error })
      }
    }
  } finally {
    pressure = Math.max(0, Math.min(6, pressure + (performance.now() > deadline ? 1 : -0.5)))
    deadline = Infinity
    layout.clear()
  }
}

// Only optional work calls this. Let one overdue task through even on a
// slow WebView so that the last update cannot starve behind an animation.
export function deferGlass(key: object, reserveMs = 1) {
  if (performance.now() + reserveMs < deadline) {
    waiting.delete(key)
    return false
  }
  const start = waiting.get(key)
  if (start === undefined) waiting.set(key, index)
  else if (index - start >= 2 && !forced) {
    forced = true
    waiting.delete(key)
    return false
  }
  return true
}

// The backdrop and rim often traverse the same elements. Reuse only the
// geometry of this synchronous frame. Never cache pixels across scenes.
type Measurement = { style: CSSStyleDeclaration; box?: DOMRect }
const layout = new Map<Element, Measurement>()
export function snapshotStyle(el: Element) {
  if (deadline === Infinity) return getComputedStyle(el)
  const read = layout.get(el)
  if (read) return read.style
  const style = getComputedStyle(el)
  layout.set(el, { style })
  return style
}
export function snapshotBox(el: Element) {
  const read = layout.get(el)
  // The renderer positions its own targets during a frame.
  if (!read || el instanceof HTMLCanvasElement) return el.getBoundingClientRect()
  return read.box ??= el.getBoundingClientRect()
}
