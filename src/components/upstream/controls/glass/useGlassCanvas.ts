/* Liquid Glass UI, MIT. Vue lifecycle for the original shared control renderer. */
import { onUpdated, shallowRef, watch } from 'vue'
import type { GlassViewHandle, GlassViewSpec } from './runtime'

export function useGlassCanvas(spec: () => GlassViewSpec) {
  const canvasRef = shallowRef<HTMLCanvasElement>()
  const ready = shallowRef(false)
  let handle: GlassViewHandle | undefined

  watch(canvasRef, (canvas, _, cleanup) => {
    if (!canvas) return
    let disposed = false
    import('./runtime')
      .then(({ getGlassRuntime }) => getGlassRuntime())
      .then(runtime => runtime.createView(canvas, spec))
      .then(view => {
        if (disposed) view.dispose()
        else {
          handle = view
          ready.value = true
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
