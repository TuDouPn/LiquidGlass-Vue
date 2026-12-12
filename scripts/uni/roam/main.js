import { createApp } from 'vue'
import '../../../src/components/upstream-utilities.css'
import Roam from './Roam.vue'

export function mount(host) {
  if (host.hasAttribute('data-v-app')) return
  const app = createApp(Roam)
  app.mount(host)
  const observer = new MutationObserver(() => {
    if (!host.isConnected) {
      observer.disconnect()
      app.unmount()
    }
  })
  observer.observe(document.body, { childList: true, subtree: true })
}
