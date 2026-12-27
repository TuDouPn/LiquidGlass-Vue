// Shared by the inline home preview and the mounted header. The first
// 1145 ms draw the wordmark in place before it flies into the header.
export function paintBrand(brand: HTMLElement) {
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

  // SVG text restarts its dash pattern for each glyph contour.
  const fontSize = parseFloat(getComputedStyle(brand).fontSize)
  const lettering = draw(brand.querySelector('text')!, fontSize * 4.2, 1.1 / scale)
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
  return { animations, flight, lettering, outline, reveal, width, height }
}

// The build inlines this on / only. Hold the flight until Vue owns the
// header, so a slow download never reveals an unmounted slider.
export function startPreview() {
  const root = document.documentElement
  const brand = document.querySelector<HTMLElement>('#app[data-prerender] .brand')
  if (!brand?.animate || scrollY || !root.hasAttribute('data-intro')) {
    root.removeAttribute('data-intro')
    return
  }
  const curtain = document.querySelector('.brand-curtain')!
  const { animations, flight, lettering, outline } = paintBrand(brand)
  flight.pause()
  flight.currentTime = 0
  curtain.classList.add('is-active')
  const events = new AbortController()
  function finish(event: Event) {
    events.abort()
    clearTimeout(timer)
    root.removeAttribute('data-intro')
    // A play() on a finished stroke would rewind it. Resume just before
    // its end, using the animation clock even if the main thread was busy.
    const progress = Math.min(1079, Number(lettering.currentTime))
    root.dataset.brandTime = event.type === 'site-mount' ? String(progress) : 'skip'
    curtain.classList.remove('is-active')
    outline.remove()
    for (const animation of animations) animation.cancel()
  }
  for (const event of ['site-mount', 'pointerdown', 'keydown', 'scroll', 'pagehide']) {
    window.addEventListener(event, finish, { passive: true, signal: events.signal })
  }
  // Leave the static links accessible if the client bundle never loads.
  const timer = setTimeout(() => finish(new Event('timeout')), 4000)
}
