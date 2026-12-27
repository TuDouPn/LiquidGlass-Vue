// Liquid Glass UI, MIT. Menu composition and styling adapted from the React menu.
import {
  Menu, MenuCheckboxItem, MenuContent, MenuGroup, MenuGroupLabel, MenuItem, MenuItemIndicator,
  MenuRadioGroup, MenuRadioItem, MenuSeparator, MenuShortcut, MenuSub, MenuSubContent,
  MenuSubTrigger, MenuTrigger,
} from '@ui-sdk/vue/menu'
import { ToolbarButton } from '@ui-sdk/vue/toolbar'
import {
  Comment, Text, cloneVNode, defineComponent, h, inject, mergeProps, normalizeClass, onMounted, provide, watchEffect,
  type Component, type FunctionalComponent, type VNode, type VNodeChild,
} from 'vue'
import GlassCard from './GlassCard.vue'
import GlassMenuRoot from './GlassMenu.vue'
import GlassPopupAnchor from './upstream/GlassPopupAnchor.vue'
import GlassPopupSurface from './upstream/GlassPopupSurface.vue'
import { groupPopupKey, menuCardKey, menuPopupKey } from './upstream/menu-context'
import { installPopupStyles, surfaceCard } from './upstream/popup'

const row = 'relative flex h-10 cursor-pointer items-center gap-2.5 rounded-2xl px-3.5 font-medium whitespace-nowrap outline-none select-none data-[disabled]:cursor-not-allowed data-[highlighted]:bg-current/10 [&_svg]:size-4 [&_svg]:shrink-0'
const surface = 'min-w-44 rounded-3xl p-1.5 text-[15px] text-neutral-900 outline-none data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900'
const trigger = 'glass-native inline-flex h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-black/10 bg-white/60 text-[15px] font-medium whitespace-nowrap text-neutral-900 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] disabled:opacity-40 dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900 [&_svg]:size-4 [&_svg]:shrink-0'
const submenuMotion = 'overflow-visible! origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-[ending-style]:duration-100 data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 data-[starting-style]:scale-[0.97] data-[starting-style]:opacity-0 motion-reduce:transition-none motion-reduce:scale-100! data-[glass-tone=dark]:[&_[data-destructive]]:text-red-400'

type PartProps<T extends abstract new (...args: never[]) => { $props: object }> = InstanceType<T>['$props']
type PartState = { state: Record<string, unknown> }
type MenuSlots = { default?: (scope: PartState) => VNodeChild }

export type GlassMenuProps = Omit<PartProps<typeof Menu>, 'items'> & PartProps<typeof GlassMenuRoot>
export const GlassMenu = GlassMenuRoot as typeof GlassMenuRoot & (new () => { $props: GlassMenuProps })

function styledPart<P extends object>(part: Component, style: string, extra?: () => VNode, item = false) {
  const render: FunctionalComponent<P, {}, MenuSlots> = (_, { attrs, slots }) =>
    h(part, mergeProps({ class: style, 'data-glass-item': item ? '' : undefined }, attrs), extra
      ? { ...slots, default: (scope: PartState) => [slots.default?.(scope), extra()] }
      : slots)
  render.inheritAttrs = false
  return render
}

function lineIcon(path: string, className?: string) {
  return h('svg', {
    'aria-hidden': true, class: className, viewBox: '0 0 24 24', fill: 'none',
    stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
  }, [h('path', { d: path })])
}

export type GlassMenuTriggerProps = PartProps<typeof MenuTrigger> & { asChild?: boolean }
export const GlassMenuTrigger = defineComponent({
  name: 'GlassMenuTrigger',
  inheritAttrs: false,
  props: { asChild: Boolean },
  setup(props, { attrs, slots }) {
    const popup = inject(menuPopupKey, null)
    const group = inject(groupPopupKey, null)
    watchEffect(cleanup => {
      if (props.asChild && popup && group) cleanup(group.register(popup.value))
    })
    const label = (children: VNodeChild) => h('span', { class: 'inline-flex items-center gap-[inherit]' }, children == null ? [] : [children])
    return () => {
      if (!props.asChild) {
        const ownPadding = /(^|\s)!?px-/.test(normalizeClass(attrs.class))
        return h(MenuTrigger, mergeProps({ class: [trigger, !ownPadding && 'px-5'], 'data-glass-host': '' }, attrs), {
          default: (scope: PartState) => [
            popup && h(GlassPopupAnchor, { popup: popup.value }),
            label(slots.default?.(scope)),
          ],
        })
      }
      return h(MenuTrigger, attrs, {
        render: ({ props: buttonProps, state }: { props: Record<string, unknown>; state: PartState['state'] }) => {
          const children = slots.default?.({ state })?.filter(child => child.type !== Comment && !(child.type === Text && !String(child.children).trim()))
          const child = children?.length === 1 ? children[0] : undefined
          if (!child) return []
          if (!popup || group) return cloneVNode(child, buttonProps, true)
          const childrenWithGlass = (content: VNodeChild) => [h(GlassPopupAnchor, { popup: popup.value }), label(content)]
          const merged = mergeProps({ 'data-glass-host': '' }, child.props ?? {}, buttonProps)
          if (typeof child.type === 'string') return h(child.type, merged, childrenWithGlass(child.children as VNodeChild))
          const childSlots = child.children as { default?: (...args: unknown[]) => VNodeChild } | null
          return h(child.type as Component, merged, {
            ...childSlots,
            default: (...args: unknown[]) => childrenWithGlass(childSlots?.default?.(...args)),
          })
        },
      })
    }
  },
}) as unknown as FunctionalComponent<GlassMenuTriggerProps, {}, MenuSlots>

export type GlassMenuContentProps = PartProps<typeof MenuContent>
export const GlassMenuContent = defineComponent({
  name: 'GlassMenuContent',
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    const popup = inject(menuPopupKey, null)
    provide(menuPopupKey, null)
    onMounted(installPopupStyles)
    return () => h(MenuContent, mergeProps({
      side: 'bottom', align: 'start', sideOffset: 8,
      class: ['group/glass', surface, !popup && 'bg-white/90 backdrop-blur-md dark:bg-neutral-900/90 dark:text-white'],
      'data-glass-popup': popup ? '' : undefined, 'data-glass-skip': '',
    }, attrs), {
      default: (scope: PartState) => [
        popup && h(GlassPopupSurface, { popup: popup.value }),
        h('div', { 'data-glass-list': '', class: 'flex flex-col' }, slots.default?.(scope)),
      ],
    })
  },
}) as unknown as FunctionalComponent<GlassMenuContentProps, {}, MenuSlots>

export type GlassMenuItemProps = PartProps<typeof MenuItem>
export type GlassMenuCheckboxItemProps = PartProps<typeof MenuCheckboxItem>
export type GlassMenuRadioItemProps = PartProps<typeof MenuRadioItem>
export type GlassMenuSubTriggerProps = PartProps<typeof MenuSubTrigger>
export type GlassMenuSubContentProps = PartProps<typeof MenuSubContent>

export const GlassMenuItem = styledPart<GlassMenuItemProps>(MenuItem,
  row + ' data-[destructive]:text-red-600 group-data-[glass-tone=dark]/glass:data-[destructive]:text-red-400')
export const GlassMenuCheckboxItem = styledPart<GlassMenuCheckboxItemProps>(MenuCheckboxItem, row,
  () => h(MenuItemIndicator, { class: 'ml-auto pl-4' }, { default: () => lineIcon('M5 12.5l4.5 4.5L19 7.5') }), true)
export const GlassMenuRadioGroup = styledPart<PartProps<typeof MenuRadioGroup>>(MenuRadioGroup, 'flex flex-col')
export const GlassMenuRadioItem = styledPart<GlassMenuRadioItemProps>(MenuRadioItem, row,
  () => h(MenuItemIndicator, { class: 'ml-auto pl-4' }, { default: () => h('span', { 'aria-hidden': true, class: 'block size-2 rounded-full bg-current' }) }), true)
export const GlassMenuGroup = styledPart<PartProps<typeof MenuGroup>>(MenuGroup, 'flex flex-col')
export const GlassMenuLabel = styledPart<PartProps<typeof MenuGroupLabel>>(MenuGroupLabel, 'px-3.5 pt-2 pb-1 text-xs font-medium opacity-55 select-none')
export const GlassMenuShortcut = styledPart<PartProps<typeof MenuShortcut>>(MenuShortcut, 'ml-auto pl-6 text-[13px] font-normal tracking-wide opacity-50')
export const GlassMenuSeparator = styledPart<PartProps<typeof MenuSeparator>>(MenuSeparator, 'mx-3.5 my-1 h-px shrink-0 bg-current/15')
export const GlassMenuSub = MenuSub
export const GlassMenuSubTrigger = styledPart<GlassMenuSubTriggerProps>(MenuSubTrigger, row + ' data-[open]:bg-current/10',
  () => lineIcon('M9 6l6 6-6 6', 'ml-auto opacity-50 rtl:-scale-x-100'), true)

export const GlassMenuSubContent: FunctionalComponent<GlassMenuSubContentProps, {}, MenuSlots> = (_, { attrs, slots }) => {
  const subCard = inject(menuCardKey, null)
  return h(MenuSubContent, mergeProps({
    sideOffset: 14, alignOffset: -6, 'data-glass-skip': '', class: [surface, submenuMotion],
  }, attrs), {
    render: ({ props, children }: { props: Record<string, unknown>; children: Component }) =>
      h(GlassCard, mergeProps(subCard?.value ?? surfaceCard(), props), { default: () => [h(children)] }),
    default: (scope: PartState) => h('div', { class: 'flex flex-col' }, [slots.default?.(scope)]),
  })
}
GlassMenuSubContent.inheritAttrs = false

export const GlassButtonGroupItem: FunctionalComponent<PartProps<typeof ToolbarButton>, {}, MenuSlots> = (_, { attrs, slots }) => {
  const group = inject(groupPopupKey, null)
  return h(ToolbarButton, mergeProps({ type: 'button', class: ['glass-native', group?.itemClass.value] }, attrs), slots)
}
GlassButtonGroupItem.inheritAttrs = false
