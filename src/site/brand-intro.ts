import { paintBrand } from './brand-paint'
import { ref } from 'vue'

export const heroCovered = ref(false)
export const heroVisible = ref(false)
export const heroLive = ref(false)
export const heroRevealing = ref(false)

// Animate the header itself so the last frame always matches its resting position.
export function playBrandIntro(brand: HTMLElement, curtain: HTMLElement) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  if (reduced.matches || scrollY || !brand.animate) return

  const intro = document.documentElement.dataset.brandTime
  if (intro === 'skip') return
  const elapsed = Number(intro || 0)
  const { animations, lettering, outline, reveal, width, height } = paintBrand(brand)
  curtain.classList.add('is-active')
  heroCovered.value = true
  // Start live sampling while the curtain is still opaque.
  lettering.onfinish = () => { heroRevealing.value = true }
  animations.push(curtain.animate([{ opacity: 1 }, { opacity: 0 }], {
    delay: 1240, duration: 620, easing: 'ease-in-out', fill: 'both',
  }))
  for (const animation of animations) {
    animation.pause()
    if (elapsed) animation.currentTime = elapsed
  }

  // The initial router view is mounted after the persistent header.
  const frame = requestAnimationFrame(() => {
    for (const animation of animations) animation.play()
    const firstStagger = animations.length
    const stagger = (selector: string, start: number, step: number, blur: number) => {
      document.querySelectorAll(selector).forEach((node, i) => reveal(node, start + i * step, 510, blur))
    }
    stagger('.site-nav', 1430, 0, 6)
    stagger('.site-nav .bar-label, .header-actions > *', 1480, 50, 6)
    stagger('.scene-controls, .hero .scenes', 1630, 100, 6)
    stagger('#hero-title span', 1760, 65, 10)
    stagger('.hero-inner > p', 2080, 0, 8)
    stagger('.hero-entrance', 2260, 0, 9)
    if (elapsed) for (const animation of animations.slice(firstStagger)) animation.currentTime = elapsed
    animations[animations.length - 1].onfinish = stop
  })

  const events = new AbortController()
  function stop() {
    if (events.signal.aborted) return
    events.abort()
    lettering.onfinish = null
    heroCovered.value = false
    heroRevealing.value = false
    curtain.classList.remove('is-active')
    cancelAnimationFrame(frame)
    outline.remove()
    for (const animation of animations) animation.cancel()
  }

  // Mobile browsers can deliver the initial resize after mount on a cached visit.
  window.addEventListener('resize', () => {
    if (document.documentElement.clientWidth !== width || innerHeight !== height) stop()
  }, { signal: events.signal })
  for (const type of ['pointerdown', 'keydown', 'scroll', 'pagehide']) {
    window.addEventListener(type, stop, { passive: true, signal: events.signal })
  }
  reduced.addEventListener('change', stop, { signal: events.signal })
  return stop
}
