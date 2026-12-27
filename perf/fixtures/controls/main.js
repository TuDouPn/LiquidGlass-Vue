import { createApp, h, ref } from 'vue'
import Slider from '../../../src/components/GlassSlider.vue'
import Switch from '../../../src/components/GlassSwitch.vue'
import Checkbox from '../../../src/components/GlassCheckbox.vue'
import Radio from '../../../src/components/GlassRadioGroup.vue'
import './style.css'

const name = location.pathname.split('/').pop()
const component = { slider: Slider, switch: Switch, checkbox: Checkbox, radio: Radio }[name]
const params = new URLSearchParams(location.search)
const count = Number(params.get('count')) || 1
const sync = params.has('sync')
const start = name === 'slider' ? 42 : name === 'radio' ? 'two' : false
const options = ['one', 'two', 'three'].map(value => ({ value, label: value }))
const events = window.changes = []
if (count > 1) document.querySelector('main').classList.add('many')
createApp({
  setup() {
    const values = Array.from({ length: count }, () => ref(start))
    return () => values.map((value, index) => h(component, {
      key: index,
      label: count === 1 ? 'Control' : '',
      modelValue: value.value,
      ...(name === 'radio' ? { options } : {}),
      'onUpdate:modelValue'(next) {
        events.push(next)
        if (sync) values.forEach(item => { item.value = next })
        else value.value = next
      },
    }))
  },
}).mount('main')
