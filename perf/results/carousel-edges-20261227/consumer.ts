import { GlassCarousel, type GlassCarouselBend, type GlassCarouselFade } from '../../../dist-lib/index.js'

const items = [{ id: 1, label: 'First', count: 42 }, { id: 2, label: 'Second', count: 0 }] as const
type Props = Parameters<typeof GlassCarousel<typeof items[number]>>[0]
const bend: GlassCarouselBend = { push: 2, reach: 1, swell: 0.1, swellReach: 1, depth: 3, split: 0.5, bow: 0.3 }
const fade: GlassCarouselFade = { edge: '16%', blur: 2 }
const primary: Props = { label: 'Album', items, fade, bend, orientation: 'vertical' }
const legacy: Props = { ...primary, fade: true, bend: false }
const numeric: Props = { ...legacy, fade: { edge: 22 } }
// @ts-expect-error Optical coefficients must be numeric.
const bad: Props = { ...primary, bend: { split: 'green' } }
