/* Liquid Glass UI, MIT. Search timing and optical settings from 476bd84. */
import type { CSSProperties } from 'vue'
import type { GlassMaterial, GlassOptics } from './layer'
const HEIGHT = 48
const DROPLETS = 4

/**
 * The field's own timing and measures, read on every render (the droplets' motion itself is the
 * engine's: BUD and SPRINGS.bud* in engine.ts). These values are the look: do not tune them casually.
 */
/**
 * The quick tempo (`tempo="quick"`, GlassTempo in engine.ts): Emil Kowalski's time for a list that
 * opens. Critically damped, the field is within 2% of its results by 250 ms and shut by 200 (about
 * 640 ms and 1.6 s by default); the text's room follows the droplets over 250 ms and 200.
 */
export const SEARCH_QUICK = {
  opening: { mass: 1, stiffness: 545, damping: 47 },
  closing: { mass: 1, stiffness: 841, damping: 58 },
  rowMs: 250,
  rowBackMs: 200,
}

export const SEARCH = {
  /** The gap between droplets, and between the field and the first one (px). */
  gap: 8,
  /** The field keeps at least this much of itself (px) when its droplets are out: fewer come out of a narrow one. */
  bodyMin: 120,
  /**
   * The field growing into its results, and shutting over them: its height rides a spring with
   * some weight. More `mass` makes it slower to start and to stop (and, past what `damping`
   * holds, it swings past its place before it settles); more `stiffness` pulls it there harder;
   * more `damping` calms it. Shutting is the softer of the two, so an emptied field never snaps.
   */
  opening: { mass: 7, stiffness: 586, damping: 132 },
  closing: { mass: 4, stiffness: 307, damping: 132 },
  /** Typed in while its droplets are out, the field takes them back in first: it opens this much later (ms). */
  meltMs: 91,
  /** The text's own room follows the field's end: over this long as the droplets come out (ms), and this long as they go back in. */
  rowMs: 500,
  rowBackMs: 248,
  /**
   * A droplet's icon rides with its droplet and comes in as it lands: it begins to show once the
   * droplet is `iconFrom` of the way out (0–1) and is all there at `iconTo`. On the way it fades
   * up, grows from its own centre (from `iconScale` × its size) and clears out of `iconBlur` px
   * of blur. Each droplet has its own way out, so the icons come in order.
   */
  iconFrom: 0.7,
  iconTo: 0.99,
  iconScale: 0.4,
  iconBlur: 7,
  /** A placeholder too long for the field flows through it at this speed (px a second), its two copies this far apart (px). */
  flowSpeed: 44,
  flowGap: 40,
  /** With `arrive`: the field comes in over this long (ms), from this much larger (×). */
  arriveMs: 149,
  arriveScale: 1.1,
}

// A flowing placeholder fades out at both ends of its room instead of being cut.
const FLOW_FADE = 'linear-gradient(to right,transparent,#000 14px,#000 calc(100% - 14px),transparent)'
const FLOW_MASK: CSSProperties = { maskImage: FLOW_FADE, WebkitMaskImage: FLOW_FADE }

const ARRIVE_CSS = `
@keyframes glass-search-in{from{opacity:0;scale:var(--glass-search-from,1.1);filter:blur(4px)}}
[data-glass-arrive]{animation:glass-search-in var(--glass-search-ms,149ms) cubic-bezier(.2,.9,.3,1.12)}
@keyframes glass-search-fade{from{opacity:0}}
@media (prefers-reduced-motion:reduce){[data-glass-arrive]{animation:glass-search-fade .15s ease-out}}
`

// The field's own glass, under yours: Button's glass with a frosted face that takes only a
// quarter of the kit's light (inner shading, the reflection across the top, the caustic), a
// hairline of dark on its very edge, and vivid colour through it. Inside that hairline its rim is
// a button's: no line of its own, only the light. The rim
// keeps its light, which leans towards the pointer as it moves around the field: that is why
// `light` stays as it is and only the face's shares are turned down. Its shadow is Card's: as
// soft, as deep and as faint, whatever the field's own height (Card casts its in CSS; here the
// glass casts it, so it follows the droplets too), and it begins right at the field's edge.
const OPTICS: GlassOptics = {
  outlineColor: '#000000',
  outlineAlpha: 0.13,
  outlineWidth: 0.85,
  inner: 0.25,
  reflection: 0.25,
  caustic: 0.25,
  rim: 0.75,
  mirror: 0.25,
  saturation: 2,
  shadow: 1.74,
  shadowSoftness: 4.17,
  shadowOffset: 1.82,
  shadowFlush: true,
}

// The look before the glass draws (first paint, and the permanent look without WebGL2).
const fallback: Record<GlassMaterial, string> = {
  // Text follows the glass's own tone once it draws, so it reads on any backdrop.
  clear:
    'border border-black/10 bg-white/70 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-neutral-900/70 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900',
  tinted: '',
}

const svg = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const
export { HEIGHT, DROPLETS, FLOW_MASK, ARRIVE_CSS, OPTICS, fallback, svg }
