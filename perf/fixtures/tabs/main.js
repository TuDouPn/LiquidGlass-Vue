import { createApp, h, ref } from 'vue'
import { Calendar, CalendarDays, CalendarRange, CalendarClock } from 'lucide-vue-next'
import GlassTabs from '../../../src/components/GlassTabs.vue'
import GlassTabBar from '../../../src/components/GlassTabBar.vue'
import './style.css'

const id = location.pathname.split('/').pop()
const bar = id.startsWith('tab-bar')
const options = ['Day', 'Week', 'Month', 'Year'].map(label => ({ value: label.toLowerCase(), label }))
const icons = [Calendar, CalendarDays, CalendarRange, CalendarClock]
const state = window.tabStats = { changes: [], value: 'week' }
createApp({
  setup() {
    const current = ref(state.value)
    const props = {
      ...(id.endsWith('-hybrid') ? { surface: 'hybrid' } : {}),
      ...(id.endsWith('-frosted') ? { surface: 'frosted' } : {}),
      ...(bar ? { items: options, inline: true } : { options }),
      label: 'Range',
      'onUpdate:modelValue'(value) {
        state.changes.push(value)
        current.value = state.value = value
      },
    }
    return () => h(bar ? GlassTabBar : GlassTabs, { ...props, modelValue: current.value },
      bar ? { icon: ({ index }) => h(icons[index], { size: 22 }) } : undefined)
  },
}).mount('main')
