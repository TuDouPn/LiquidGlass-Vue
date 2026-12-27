import { onBeforeUnmount, onMounted, ref } from 'vue'

// Reserve the server-rendered layout and mount expensive enhancements once.
// Keep them mounted on subsequent scrolls so form state and focus survive.
export function useNearViewport(defer: boolean, margin: number) {
  const target = ref<HTMLElement>()
  const ready = ref(!defer)
  let observer: IntersectionObserver | undefined
  function activate() {
    observer?.disconnect()
    observer = undefined
    ready.value = true
  }
  if (defer) {
    onMounted(() => {
      if (ready.value || !target.value || typeof IntersectionObserver === 'undefined') return activate()
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) activate()
      }, { rootMargin: margin + 'px 0px' })
      observer.observe(target.value)
    })
    onBeforeUnmount(() => observer?.disconnect())
  }
  return { target, ready, activate }
}
