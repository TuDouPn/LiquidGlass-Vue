import { onBeforeUnmount } from 'vue'

// A fieldset can disable a native control without changing its disabled prop.
// Observe only during a press. :disabled respects the first legend exception.
export function useFieldsetGuard(cancel: () => void) {
  let observer: MutationObserver | undefined

  function stop() {
    observer?.disconnect()
    observer = undefined
  }
  onBeforeUnmount(stop)

  function start(control: HTMLElement) {
    if (control.matches(':disabled')) return false
    let fieldset = control.closest('fieldset')
    if (!fieldset) return true
    observer = new MutationObserver(() => {
      if (control.matches(':disabled')) cancel()
    })
    while (fieldset) {
      observer.observe(fieldset, { attributeFilter: ['disabled'] })
      fieldset = fieldset.parentElement?.closest('fieldset') ?? null
    }
    return true
  }
  return { start, stop }
}
