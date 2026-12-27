/* Liquid Glass UI, MIT. Vue lifecycle for the original shared control renderer. */
import { computed, onUpdated, shallowRef, watch } from 'vue'
import type { GlassViewHandle, GlassViewSpec } from './runtime'

// Controls mounting together share the lazy module load and initialization.
// Keep it behind the canvas ref so SSR never starts the renderer.
const load = () => import('./runtime').then(({ getGlassRuntime }) => getGlassRuntime())
let runtime: ReturnType<typeof load> | undefined

export function useGlassCanvas(spec: () => GlassViewSpec) {
  const canvasRef = shallowRef<HTMLCanvasElement>()
  const ready = shallowRef(false)
  // A view is requested more than once per frame. Rebuild its callbacks only
  // when reactive sizing inputs change; each callback still reads live state.
  const viewSpec = computed(spec)
  let handle: GlassViewHandle | undefined

  watch(canvasRef, (canvas, _, cleanup) => {
    if (!canvas) return
    let disposed = false
    runtime ??= load().catch(error => {
      runtime = undefined
      throw error
    })
    runtime.then(renderer => {
      if (disposed) return
      handle = renderer.createView(canvas, () => viewSpec.value, gone => {
        if (disposed) return
        canvas.style.visibility = gone ? 'hidden' : ''
        ready.value = !gone
      })
    }).catch(() => { if (!disposed) ready.value = false })
    cleanup(() => {
      disposed = true
      handle?.dispose()
      handle = undefined
      ready.value = false
    })
  }, { flush: 'post' })

  const invalidate = (event?: PointerEvent) => handle?.invalidate(event)
  onUpdated(invalidate)
  return { canvasRef, ready, invalidate }
}
