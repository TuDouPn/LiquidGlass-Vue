import { createApp, nextTick } from 'vue'
import '../components/upstream-utilities.css'
import Cases from './Cases.vue'
import Roam from '../roam/Roam.vue'

let app, root
export const revision = __BENCH_REF__
export function mount(host) {
  root = host
  return show('Tabs')
}
export async function show(name) {
  app?.unmount()
  await nextTick()
  window.scrollTo(0, 0)
  app = name === 'Roam' ? createApp(Roam) : createApp(Cases, {name})
  app.mount(root)
  await nextTick()
}
