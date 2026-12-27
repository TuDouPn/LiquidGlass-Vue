import { createApp, h, ref, nextTick } from 'vue'
import GlassCard from '../../../src/components/GlassCard.vue'
import './style.css'

const params = new URLSearchParams(location.search)
const count = ref(Number(params.get('count') || 1))
const kind = ref(params.get('surface') || 'frosted')
const width = ref(334)
const live = params.has('live')
const frame = params.has('frame')
const blur = ref(frame ? 10.25 : 10)
const bend = ref('radial')
const tint = ref(0.6)
const id = ref(0)
const clicks = []
window.fixture = {
  clicks,
  async update(changes) {
    for (const [k, value] of Object.entries(changes)) {
      if (k === 'dark') document.documentElement.classList.toggle('dark', value)
      else if (k === 'background') document.querySelector('main').style.setProperty('--tone', value)
      else ({ count, kind, width, blur, id, bend, tint })[k].value = value
    }
    await nextTick()
  },
}
createApp(() => Array.from({ length: count.value }, (_, i) =>
  h(GlassCard, { key: id.value + ':' + i, class: 'plate', live, adaptive: false, surface: kind.value,
    blur: blur.value, style: { width: width.value + 'px' }, onClick() { clicks.push(i) },
    ...(frame ? {
      tint: tint.value,
      optics: { frame: true, bendMode: bend.value, borderColor: '#000000', borderAlpha: 0, frostMix: 0.89,
        frostEdge: 1.15, bendDepth: 0.7, bendCurve: 12, dark: { tintColor: '#333333', tint: 0.7 } },
    } : {}),
  }, () => 'Glass ' + (i + 1))
)).mount('main')
