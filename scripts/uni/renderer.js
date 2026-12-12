import { createApp, h, onUnmounted, shallowRef } from 'vue'
import GlassCard from '../../src/components/GlassCard.vue'
import GlassButton from '../../src/components/GlassButton.vue'
import GlassSwitch from '../../src/components/GlassSwitch.vue'
import GlassSlider from '../../src/components/GlassSlider.vue'
import css from './renderer.css?inline'

const style = document.createElement('style')
style.textContent = css
document.head.appendChild(style)

const components = { card: GlassCard, button: GlassButton, switch: GlassSwitch, slider: GlassSlider }
const views = new Map()
let serial = 0

// App renderjs does not reliably deliver Vue teardown hooks when a page removes a view.
const observer = new MutationObserver(() => {
  for (const [host, view] of views) {
    if (!host.isConnected) {
      views.delete(host)
      view.app.unmount()
    }
  }
  if (!views.size) observer.disconnect()
})

// Let the WebView own the whole drag. The page only receives the committed
// value, so a delayed cross-layer echo cannot pull the thumb backwards.
function sliderCommit(host, state, notify) {
  let pointer = null
  let start
  function down(event) {
    if (pointer !== null || event.button !== 0 || state.value.props.disabled) return
    if (!event.target.closest('[data-slot=slider-track]')) return
    pointer = event.pointerId
    start = state.value.props.modelValue
  }
  function finish(event) {
    if (pointer !== event.pointerId) return
    pointer = null
    if (start !== state.value.props.modelValue) notify(state.value.props.modelValue)
  }
  const endEvents = ['pointerup', 'pointercancel', 'lostpointercapture']
  host.addEventListener('pointerdown', down, true)
  for (const type of endEvents) host.addEventListener(type, finish)
  onUnmounted(() => {
    host.removeEventListener('pointerdown', down, true)
    for (const type of endEvents) host.removeEventListener(type, finish)
  })
  return value => { if (pointer === null) notify(value) }
}

export function update(host, config, notify) {
  const previous = views.get(host)
  if (previous) {
    previous.config.value = config
    return
  }

  const state = shallowRef(config)
  const app = createApp({
    setup() {
      const commit = config.kind === 'slider' ? sliderCommit(host, state, notify) : notify
      return () => {
        const { kind, props } = state.value
        const attrs = { ...props }
        if (kind === 'button' || kind === 'card') attrs.class = 'lg-fill'
        if (kind === 'slider') attrs.class = 'lg-track'
        if (kind === 'button') attrs.onClick = () => notify('click')
        if (kind === 'slider' || kind === 'switch') {
          attrs['onUpdate:modelValue'] = value => {
            if (value === state.value.props.modelValue) return
            state.value = { kind, props: { ...state.value.props, modelValue: value } }
            commit(value)
          }
        }
        return h(components[kind], attrs)
      }
    },
  })
  app.config.idPrefix = 'lg' + ++serial
  app.mount(host)
  views.set(host, { app, config: state })
  if (views.size === 1) observer.observe(document.body, { childList: true, subtree: true })
}
