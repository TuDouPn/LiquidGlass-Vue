import { createApp, h, ref, withDirectives, vShow, reactive } from 'vue'
import { Calendar, CalendarDays, CalendarRange, CalendarClock } from 'lucide-vue-next'
import Bar from '@bar/GlassTabBar.vue'
import Panel from '@bar/GlassTabBarPanel.vue'
import './style.css'

const icons = [Calendar, CalendarDays, CalendarRange, CalendarClock]
const items = ['Day', 'Week', 'Month', 'Year'].map(label => ({ value: label.toLowerCase(), label }))
const state = window.tabStats = { changes: [], value: 'week' }
const options = window.options = reactive({ items, controlled: true, accept: true, keep: true, value: 'week', initial: 'week' })
const content = item => [
  h('strong', item.label),
  h('input', { 'aria-label': item.label, placeholder: 'Notes', style: 'display:block;padding:8px' }),
]
createApp({
  setup() {
    const bar = ref()
    return () => {
      const props = {
        ref: bar, items: options.items, inline: true, label: 'Range',
        ...(options.controlled ? { modelValue: options.value } : { defaultValue: options.initial }),
        'onUpdate:modelValue'(value) {
          state.changes.push(value)
          if (options.accept && options.controlled) options.value = value
          state.value = value
        },
      }
      const slots = { icon: ({ index }) => h(icons[index], { size: 22 }) }
      if (Panel) {
        slots.default = () => options.items.map(item => h(Panel, {
          key: item.value, value: item.value, 'data-page': item.value,
          ...(options.keep ? {} : { keepMounted: false }),
        }, () => content(item)))
        return h(Bar, props, slots)
      }
      return [
        ...options.items.map(item => withDirectives(h('div', {
          key: item.value, 'data-page': item.value, tabindex: 0,
        }, content(item)), [[vShow, item.value === options.value]])),
        h(Bar, props, slots),
      ]
    }
  },
}).mount('main')
