import { ref } from 'vue'

export const heroCovered = ref(false)
export const heroVisible = ref(false)
export const heroLive = ref(false)
export const heroRevealing = ref(false)

// Animate the header itself so the last frame always matches its resting position.
export function playBrandIntro(brand: HTMLElement, curtain: HTMLElement) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  if (reduced.matches || scrollY || !brand.animate) return

  const box = brand.getBoundingClientRect()
  const width = document.documentElement.clientWidth
  const height = innerHeight
  const dx = width / 2 - box.left - box.width / 2
  const dy = height / 2 - box.top - box.height / 2
  const scale = Math.min(4, innerWidth * .82 / box.width, height * .24 / box.height)
  const center = `translate(${dx}px,${dy}px) scale(${scale})`
  const duration = 2100
  const flight = brand.animate([
    { transform: center, offset: 0 },
    { transform: center, offset: .55, easing: 'cubic-bezier(.5,0,.22,1)' },
    { transform: 'translate(0,0) scale(1)', offset: 1 },
  ], { duration })
  const animations = [flight]
  const draw = (element: SVGElement, length: number, width: number) => {
    const stroke = element.animate([
      { strokeDashoffset: length, opacity: 0 },
      { strokeDashoffset: length * .95, opacity: 1, offset: .08 },
      { strokeDashoffset: 0, opacity: 1, offset: .77 },
      { strokeDashoffset: 0, opacity: 0 },
    ].map(frame => ({ ...frame, strokeDasharray: String(length), strokeWidth: String(width) })),
    { duration: 1080, fill: 'both' })
    animations.push(stroke)
    return stroke
  }

  curtain.classList.add('is-active')
  heroCovered.value = true
  // SVG text restarts its dash pattern for each glyph contour.
  const fontSize = parseFloat(getComputedStyle(brand).fontSize)
  // Switching to live sampling rebuilds the glass layers. Do this under the
  // opaque curtain, before the first control fades in, even on a cached visit.
  const lettering = draw(brand.querySelector('text')!, fontSize * 4.2, 1.1 / scale)
  lettering.onfinish = () => { heroRevealing.value = true }
  const logo = brand.querySelector('svg')!
  const outline = logo.querySelector('use')!.cloneNode() as SVGUseElement
  outline.setAttribute('fill', 'none')
  outline.setAttribute('stroke', '#5898ee')
  logo.append(outline)
  draw(outline, logo.querySelector('path')!.getTotalLength(), 240 / (fontSize * 1.32 * scale))

  function reveal(node: Element, delay: number, duration: number, blur = 0) {
    // Fade the composite, not its backdrop. The material selector inside the
    // panel must be able to sample its parent even before the reveal starts.
    const frames = node.classList.contains('scene-controls')
      ? [{ filter: `blur(${blur}px) opacity(0)` }, { filter: 'blur(0px) opacity(1)' }]
      : [{ opacity: 0, filter: `blur(${blur}px)` }, { opacity: 1, filter: 'blur(0px)' }]
    animations.push(node.animate(frames, { delay, duration, easing: 'cubic-bezier(.22,.7,.32,1)', fill: 'backwards' }))
  }
  reveal(brand.querySelector('.brand-name span')!, 825, 320)
  for (const layer of logo.children) {
    if (layer !== outline && layer.localName !== 'defs') reveal(layer, 800, 320)
  }
  animations.push(curtain.animate([{ opacity: 1 }, { opacity: 0 }], {
    delay: 1240, duration: 620, easing: 'ease-in-out', fill: 'both',
  }))
  for (const animation of animations) animation.pause()

  // The initial router view is mounted after the persistent header.
  const frame = requestAnimationFrame(() => {
    for (const animation of animations) animation.play()
    const stagger = (selector: string, start: number, step: number, blur: number) => {
      document.querySelectorAll(selector).forEach((node, i) => reveal(node, start + i * step, 510, blur))
    }
    stagger('.site-nav', 1430, 0, 6)
    stagger('.site-nav .bar-label, .header-actions > *', 1480, 50, 6)
    stagger('.scene-controls, .hero .scenes', 1630, 100, 6)
    stagger('#hero-title span', 1760, 65, 10)
    stagger('.hero-inner > p', 2080, 0, 8)
    stagger('.hero-entrance', 2260, 0, 9)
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
