/* Liquid Glass UI, MIT. Vue lifecycle for the original shared control renderer. */
import { computed, onBeforeMount, onUpdated, shallowRef, watch } from 'vue'
import type { GlassViewHandle, GlassViewSpec } from './runtime'

// Controls mounting together share the lazy module load and initialization.
// Start only on the client, just before mount.
const load = () => import('./runtime').then(({ getGlassRuntime }) => getGlassRuntime())
let runtime: ReturnType<typeof load> | undefined

function preload() {
  return runtime ??= load().catch(error => {
    runtime = undefined
    throw error
  })
}

export function useGlassCanvas(spec: () => GlassViewSpec, color: () => string | undefined) {
  const canvasRef = shallowRef<HTMLCanvasElement>()
  const ready = shallowRef(false)
  // A view is requested more than once per frame. Rebuild its callbacks only
  // when reactive sizing inputs change; each callback still reads live state.
  const viewSpec = computed(spec)
  let handle: GlassViewHandle | undefined

  // Start fetching the shared renderer before the control subtree mounts.
  // SSR never calls this hook. Create views only once their canvas exists.
  onBeforeMount(() => { void preload().catch(() => {}) })
  watch(canvasRef, (canvas, _, cleanup) => {
    if (!canvas) return
    let disposed = false
    preload().then(renderer => {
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
  // The backing canvas is detached. Resolve inherited colors on the mounted
  // canvas when the theme changes, outside the animation loop.
  let resolved: string | undefined
  watch([canvasRef, color], ([canvas, value], _, cleanup) => {
    if (!canvas) return
    if (!value || !/var\(|currentcolor/i.test(value)) {
      resolved = value
      invalidate()
      return
    }
    canvas.style.color = value
    const refresh = () => {
      const next = getComputedStyle(canvas).color
      if (next === resolved) return
      resolved = next
      invalidate()
    }
    const observer = new MutationObserver(refresh)
    for (let el = canvas.parentElement; el; el = el.parentElement) {
      observer.observe(el, { attributeFilter: ['class', 'style', 'data-theme'] })
    }
    const scheme = matchMedia('(prefers-color-scheme: dark)')
    scheme.addEventListener('change', refresh)
    refresh()
    cleanup(() => {
      observer.disconnect()
      scheme.removeEventListener('change', refresh)
      canvas.style.removeProperty('color')
    })
  }, { flush: 'post' })
  onUpdated(invalidate)
  const flushDrag = (event: PointerEvent) => handle?.flushDrag(event)
  return { canvasRef, ready, invalidate, flushDrag, canvasColor: () => resolved }
}
