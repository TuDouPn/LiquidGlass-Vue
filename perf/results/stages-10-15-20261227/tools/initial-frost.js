import { createApp, h, ref, nextTick } from 'vue'
import GlassCard from '../../../src/components/GlassCard.vue'
import './style.css'

const params = new URLSearchParams(location.search)
const count = ref(Number(params.get('count') || 1))
const kind = ref(params.get('surface') || 'frosted')
const width = ref(334)
const live = params.has('live')
const blur = ref(10)
const id = ref(0)
const clicks = []
window.fixture = {
  clicks,
  async update(changes) {
    for (const [k, value] of Object.entries(changes)) {
      if (k === 'dark') document.documentElement.classList.toggle('dark', value)
      else if (k === 'background') document.querySelector('main').style.setProperty('--tone', value)
      else ({ count, kind, width, blur, id })[k].value = value
    }
    await nextTick()
  },
}
createApp(() => Array.from({ length: count.value }, (_, i) =>
  h(GlassCard, { key: id.value + ':' + i, class: 'plate', live, adaptive: false, surface: kind.value,
    blur: blur.value, style: { width: width.value + 'px' }, onClick() { clicks.push(i) } }, () => 'Glass ' + (i + 1))
)).mount('main')
