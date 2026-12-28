import type { ComputedRef, InjectionKey } from 'vue'
import type { GlassPopup, surfaceCard } from './popup'

export const menuPopupKey: InjectionKey<ComputedRef<GlassPopup> | null> = Symbol('GlassMenu popup')
// Content consumes the popup once. Its nested cards still use this menu's
// resolved finish, including a local override of the page provider.
export const menuCardKey: InjectionKey<ComputedRef<ReturnType<typeof surfaceCard>>> = Symbol('GlassMenu card')
export const groupPopupKey: InjectionKey<{
  itemClass: ComputedRef<string>
  register: (popup: GlassPopup) => () => void
}> = Symbol('GlassButtonGroup popup')
