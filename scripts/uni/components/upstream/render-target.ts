// The engine writes only origin-clean WebGL output to its presentation
// canvases. Other canvases still need the snapshotter's origin check.
export const renderTargets = new WeakSet<HTMLCanvasElement>()

const previous = new WeakMap<HTMLCanvasElement, { willChange: string; contain: string }>()

export function attachTarget(canvas: HTMLCanvasElement, touch: boolean) {
  renderTargets.add(canvas)
  if (touch && !previous.has(canvas)) {
    previous.set(canvas, { willChange: canvas.style.willChange, contain: canvas.style.contain })
    canvas.style.willChange = 'transform'
    canvas.style.contain = 'paint'
  }
}
export function detachTarget(canvas: HTMLCanvasElement) {
  renderTargets.delete(canvas)
  const saved = previous.get(canvas)
  if (!saved) return
  if (canvas.style.willChange === 'transform') canvas.style.willChange = saved.willChange
  if (canvas.style.contain === 'paint') canvas.style.contain = saved.contain
  previous.delete(canvas)
}

// Keep the DOM, input coordinates and text at CSS resolution. On touch
// screens cap the offscreen glass buffers, where every pixel is shaded,
// copied and composited per frame. Do not change scale as a lens moves.
export function glassDpr(touch: boolean, text = false) {
  return Math.min(window.devicePixelRatio || 1, touch && !text ? 1.5 : 2)
}
