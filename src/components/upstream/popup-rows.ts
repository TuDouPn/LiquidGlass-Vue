import { defineComponent, h, useId, type PropType } from 'vue'
import { usePart } from '@ui-sdk/vue/primitive'
import { select } from '@ui-sdk/core/select'
import { menu } from '@ui-sdk/core/menu'
import type { GlassMenuEntry } from './menu-types'
import { LAST_STAGGERED_PLACE } from './popup'

// Plain rows need neither a per-row slot nor a wrapper for recursive
// submenus. The SDK still binds each element, including focus, typeahead,
// disabled state, selection and ARIA attributes.
export const optionStyle = 'relative flex cursor-pointer items-center justify-between gap-2 font-medium outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 data-[highlighted]:bg-black/8 data-[selected]:font-semibold dark:data-[highlighted]:bg-white/12'
export const menuRowStyle = 'relative flex h-10 cursor-pointer items-center gap-2.5 rounded-2xl px-3.5 font-medium whitespace-nowrap outline-none select-none data-[disabled]:cursor-not-allowed data-[highlighted]:bg-current/10 [&_svg]:size-4 [&_svg]:shrink-0'
export const destructiveStyle = 'data-[destructive]:text-red-600 group-data-[glass-tone=dark]/glass:data-[destructive]:text-red-400'
const positions = Array.from({ length: LAST_STAGGERED_PLACE + 1 }, (_, index) => ({ '--glass-i': index }))
type Option = { value: string; label: string; disabled?: boolean }

export const PlainOption = defineComponent({
  inheritAttrs: false,
  props: {
    option: { type: Object as PropType<Option>, required: true },
    rowClass: { type: String, required: true },
    index: { type: Number, required: true },
  },
  setup(props) {
    return usePart(select, 'item', () => {
      const { value, label, disabled } = props.option
      return { id: value, value, label, disabled }
    }, () => ({ class: optionStyle + ' ' + props.rowClass, style: positions[Math.min(props.index, LAST_STAGGERED_PLACE)] }), {
      tag: 'div', children: () => h('span', { class: 'min-w-0 truncate' }, props.option.label),
    })
  },
})

export const PlainMenuItem = defineComponent({
  inheritAttrs: false,
  props: {
    item: { type: Object as PropType<GlassMenuEntry>, required: true },
    index: { type: Number, required: true },
  },
  emits: ['select'],
  setup(props, { emit }) {
    const id = useId()
    const onSelect = () => emit('select', props.item.value)
    return usePart(menu, 'item', () => ({ id, label: props.item.label, disabled: props.item.disabled, onSelect }), () => ({
      class: menuRowStyle + ' ' + destructiveStyle,
      style: positions[Math.min(props.index, LAST_STAGGERED_PLACE)],
      'data-destructive': props.item.destructive ? '' : undefined,
    }), { tag: 'div', children: () => props.item.label })
  },
})
