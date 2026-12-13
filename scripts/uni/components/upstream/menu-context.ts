import type { ComputedRef, InjectionKey } from 'vue'
import type { GlassPopup } from './popup'

export const menuPopupKey: InjectionKey<ComputedRef<GlassPopup> | null> = Symbol('GlassMenu popup')
export const groupPopupKey: InjectionKey<{
  itemClass: ComputedRef<string>
  register: (popup: GlassPopup) => () => void
}> = Symbol('GlassButtonGroup popup')
