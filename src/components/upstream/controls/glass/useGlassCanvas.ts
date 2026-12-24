/* Liquid Glass UI, MIT. Vue lifecycle for the original shared control renderer. */
import { computed, onUpdated, shallowRef, watch } from 'vue'
import type { GlassViewHandle, GlassViewSpec } from './runtime'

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
    let lost = false
    import('./runtime')
      .then(({ getGlassRuntime }) => getGlassRuntime())
      .then(runtime => runtime.createView(canvas, () => viewSpec.value, gone => {
        if (disposed) return
        lost = gone
        canvas.style.visibility = gone ? 'hidden' : ''
        ready.value = !gone
      }))
      .then(view => {
        if (disposed) view.dispose()
        else {
          handle = view
          ready.value = !lost
          view.invalidate()
        }
      })
      .catch(() => { if (!disposed) ready.value = false })
    cleanup(() => {
      disposed = true
      handle?.dispose()
      handle = undefined
      ready.value = false
    })
  }, { flush: 'post' })

  const invalidate = () => handle?.invalidate()
  onUpdated(invalidate)
  return { canvasRef, ready, invalidate }
}
