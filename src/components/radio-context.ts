import type { InjectionKey, Ref } from 'vue'
import { glassTokens } from './upstream/controls/glass/tokens'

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

// --- Selected fill tone -------------------------------------------------------
// A flat tokens.accent fill is bright enough that the rim of the glass cap disappears
// into it. The radio therefore pulls the default fill a little toward tokens.accentDeep
// and deepens the outer band of the fill, so the lens edge, its refraction and the white
// dot keep their contrast. A custom `color` keeps its own hue in the centre; only its
// rim is deepened.

/** How far the default fill moves from tokens.accent toward tokens.accentDeep. */
export const DEFAULT_TONE = 0.12
/** How far the outer band of the fill moves toward the deep tone. */
export const EDGE_DEPTH = 0.38
/** Where the rim gradient starts, as a fraction of the radius. */
export const EDGE_START = 0.58

function parseHex(hex: string): [number, number, number] | null {
  const h = hex.trim().replace(/^#/, '')
  if (!/^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(h)) return null
  const full = h.length === 3 ? h.replace(/./g, '$&$&') : h
  const n = parseInt(full, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Mix two hex colours; anything that is not a hex colour falls back to `to`. */
export function mixHex(from: string, to: string, t: number): string {
  const a = parseHex(from)
  const b = parseHex(to)
  if (!a || !b) return to
  const m = (x: number, y: number) => Math.round(x + (y - x) * t)
  return `#${[m(a[0], b[0]), m(a[1], b[1]), m(a[2], b[2])].map(v => v.toString(16).padStart(2, '0')).join('')}`
}

/** The fill under the glass: the centre tone and the deeper tone used for the rim band. */
export function fillTones(
  accent: string,
  accentDeep: string,
  custom: string | undefined,
): { center: string; rim: string } {
  if (!custom) {
    return {
      center: mixHex(accent, accentDeep, DEFAULT_TONE),
      rim: mixHex(accent, accentDeep, DEFAULT_TONE + (1 - DEFAULT_TONE) * EDGE_DEPTH),
    }
  }
  // Canvas serializes opaque sRGB as hex. Preserve alpha and wide-gamut colors.
  return { center: custom, rim: custom.startsWith('#') ? mixHex(custom, '#000000', 0.45 * EDGE_DEPTH + 0.1) : custom }
}

/**
 * The same default fill for the no-WebGL fallback, where no tokens are handed in.
 * accent / accentDeep are identical in the light and dark token sets.
 */
export const FALLBACK_ACCENT = mixHex(glassTokens.light.accent, glassTokens.light.accentDeep, DEFAULT_TONE)
