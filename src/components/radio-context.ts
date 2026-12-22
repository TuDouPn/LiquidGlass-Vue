import type { InjectionKey, Ref } from 'vue'

export type GlassRadioSize = 'sm' | 'md' | 'lg'

export type GlassRadioContext = {
  model: Ref<string | null>
  size: Ref<GlassRadioSize>
  theme: Ref<'light' | 'dark' | undefined>
  color: Ref<string | undefined>
  disabled: Ref<boolean>
  swell: Ref<number>
}

export const glassRadioKey: InjectionKey<GlassRadioContext> = Symbol('glass-radio-group')

/** Design units: a 100-unit glass cap over a recessed ring, the same frame GlassCheckbox uses. */
export const BOX = 100
export const MARGIN = { x: 40, top: 40, bottom: 120 }
export const boxSizes: Record<GlassRadioSize, number> = { sm: 18, md: 22, lg: 28 }
/** The cap overhangs the ring and bends it at rest too, so the glass always reads as glass. */
export const CAP = 1.2
export const REST_BEND = 0.55
