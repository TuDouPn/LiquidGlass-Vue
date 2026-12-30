// Liquid Glass UI, MIT. Vue binding for glass-tab-bar.tsx at 38ed8b9.
// The nav owns the background and search button. The track holds only the tabs.
import { cancelSnapshots, drawAround, drawDom } from './dom-snapshot'
import { emptyCanvas } from './offscreen'
import { getGlassEngine, rgbCss, surfaceColorOf, type GlassView, type Rgb } from './engine'
import { stretchGlass } from './layer'
import { invalidateIcon, paintOptions } from './paint-options'
import { faceOf } from './glass-surface'
import { TAB_BAR, createTabBarMotion, type TabBarFrame, type TabBarSize } from './glass-tab-bar-motion'

/** The lens is shaded as Tabs' lens is when it is open (GlassLens): this share of the shader's first lens. */
const SHADE = (80 * 1.35) / 120

const PILL_OVER = 4
/** The bar's canvas keeps room for this much stretch. */
const STRETCH = 0.18
/** The page is pictured this far round the lens's canvas (px): what a pulled bar comes over. */
const ROOM = 40
/** The lens's canvas past the bar: at its sides, above it, and below it for its shadow (px). */
const PAD = { x: 32, top: 20, bottom: 44 }
/** From here on the lens covers what is under it, and the tabs read as unchosen around it. */
const COVERS = 0.25

export function tabGeometry(track: HTMLElement): TabBarSize {
  const buttons = track.querySelectorAll<HTMLButtonElement>('[data-glass-option]')
  return {
    w: track.offsetWidth,
    h: track.offsetHeight,
    slots: Array.from(buttons, el => ({ x: el.offsetLeft + el.offsetWidth / 2, w: el.offsetWidth, off: el.disabled })),
  }
}

export function bindTabBar(host: HTMLElement, track: HTMLElement, pill: HTMLElement, canvas: HTMLCanvasElement,
  options: { live: () => boolean; lens: () => 'liquid' | 'frosted' }) {
  const ctx = canvas.getContext('2d')
  const engine = getGlassEngine()
  if (!ctx || !engine) return
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')

  const tabs = () => [...track.querySelectorAll<HTMLButtonElement>('[data-glass-option]')]
  const chosen = () => tabs().findIndex(el => el.hasAttribute('aria-current') || el.getAttribute('aria-selected') === 'true')
  const measure = () => tabGeometry(track)
  let size = measure()
  const motion = createTabBarMotion(size, Math.max(0, chosen()))
  let now: TabBarFrame | null = null
  let stopDriving: (() => void) | null = null
  let lost = false
  let disposed = false

  // What the lens shows: the page behind the bar and the tabs, each pictured once a press.
  const page = { canvas: emptyCanvas(), stale: true }
  const labels = { canvas: emptyCanvas(), stale: true }
  let surface: Rgb = [1, 1, 1]
  let pillColor = ''
  const dprNow = () => Math.min(window.devicePixelRatio || 1, 2)
  let paintedDpr = 0
  const fit = (c: HTMLCanvasElement, w: number, h: number) => {
    const dpr = dprNow()
    const width = Math.max(1, Math.round(w * dpr))
    const height = Math.max(1, Math.round(h * dpr))
    if (c.width !== width) c.width = width
    if (c.height !== height) c.height = height
    const x = c.getContext('2d')!
    x.setTransform(dpr, 0, 0, dpr, 0, 0)
    x.clearRect(0, 0, w, h)
    return x
  }
  /** Where the bar rests in the window, its pull left out. */
  const restAt = () => {
    const r = track.getBoundingClientRect()
    return { left: r.left + r.width / 2 - (now?.bar.x ?? 0) - size.w / 2, top: r.top + r.height / 2 - (now?.bar.y ?? 0) - size.h / 2 }
  }
  const invalidatePage = () => { page.stale = true; again() }
  const takePage = () => {
    page.stale = false
    const s = engine.resolveColor(surfaceColorOf(host.parentElement))
    surface = [s[0], s[1], s[2]]
    const x = PAD.x + ROOM
    const y = PAD.bottom + ROOM
    const at = restAt()
    const pc = fit(page.canvas, size.w + 2 * x, size.h + 2 * y)
    pc.fillStyle = rgbCss(surface)
    pc.fillRect(0, 0, size.w + 2 * x, size.h + 2 * y)
    drawDom(pc, document.body, {
      origin: { left: at.left - x, top: at.top - y },
      region: { left: at.left - x, top: at.top - y, right: at.left + size.w + x, bottom: at.top + size.h + y },
      skip: (el) => el === host || el.hasAttribute('data-glass-skip'),
      onStale: invalidatePage,
    })
  }
  const takeLabels = () => {
    labels.stale = false
    const st = getComputedStyle(pill)
    const accent = st.color
    pillColor = st.backgroundColor
    const lc = fit(labels.canvas, size.w, size.h)
    // The tabs are read as they are laid out, not as the bar is stretched on this frame.
    const { translate, scale } = host.style
    host.style.translate = host.style.scale = ''
    paintOptions(lc, lc, track, accent, () => accent, () => {
      labels.stale = true
      again()
    }, true)
    host.style.translate = translate
    host.style.scale = scale
  }
  const again = () => {
    if (!disposed) {
      view.repaint = true
      engine.wake()
    }
  }

  const clearPill = () => {
    for (const name of ['left', 'right', 'top', 'bottom', 'width', 'height', 'opacity']) pill.style.removeProperty(name)
  }
  const stop = () => {
    stopDriving?.()
    stopDriving = null
    now = null
    clearPill()
    host.style.translate = host.style.scale = ''
    delete track.dataset.glassMoving
    delete track.dataset.glassTraveling
    delete track.dataset.glassAnimating
    canvas.style.opacity = '0'
    stretchGlass(host, 1, 1, STRETCH)
    view.dirty = true
    engine.wake()
  }
  /** One frame of the motion, before any glass is measured or drawn. */
  const step = (dt: number) => {
    if (!view.visible || reduced.matches || !size.slots.length) {
      motion.release(false)
      motion.rest(Math.max(0, chosen()))
      stop()
      return false
    }
    const f = motion.step(dt)
    if (!f.moving) {
      stop()
      return false
    }
    now = f
    const { bar, lens, up } = f
    host.style.translate = `${bar.x.toFixed(3)}px ${bar.y.toFixed(3)}px`
    // The host and its backing layer use the same rounded transform. Once
    // the remaining stretch is subpixel, the lens alone needs to move.
    const sx = Math.round(bar.sx * 10000) / 10000
    const sy = Math.round(bar.sy * 10000) / 10000
    bar.sx = sx
    bar.sy = sy
    host.style.scale = `${sx} ${sy}`
    stretchGlass(host, sx, sy, STRETCH)
    const h = pillHeight(f)
    pill.style.left = `${(lens.x - lens.w / 2).toFixed(2)}px`
    pill.style.right = 'auto'
    pill.style.top = `${((size.h - h) / 2).toFixed(2)}px`
    pill.style.bottom = 'auto'
    pill.style.width = `${lens.w.toFixed(2)}px`
    pill.style.height = `${h.toFixed(2)}px`
    pill.style.opacity = (1 - up).toFixed(3)
    canvas.style.opacity = Math.min(1, up / COVERS).toFixed(3)
    track.toggleAttribute('data-glass-animating', true)
    track.toggleAttribute('data-glass-moving', up >= COVERS)
    track.toggleAttribute('data-glass-traveling', motion.held || up > 0.01)
    return true
  }
  const pillHeight = (f: TabBarFrame) => (size.h - 2 * PILL_OVER + f.lens.grow) * f.lens.sy
  const run = () => {
    stopDriving ??= engine.drive(step)
    engine.wake()
  }

  const backdrop = host.querySelector<HTMLCanvasElement>(':scope > canvas')
  const view: GlassView = {
    canvas,
    ctx,
    dirty: false,
    visible: false,
    releaseOffscreen: () => {
      cancelSnapshots(invalidatePage, again)
      page.stale = labels.stale = true
      page.canvas.width = page.canvas.height = 0
      labels.canvas.width = labels.canvas.height = 0
    },
    step: (_, still) => {
      if (still && now) {
        motion.release(false)
        motion.rest(Math.max(0, chosen()))
        stop()
      }
      return !!now
    },
    lens: () => {
      const f = now
      if (!f || f.up < 0.002) return null
      const { bar, lens, up } = f
      const lensGlass = options.lens()
      const h = pillHeight(f)
      // Shaded as GlassLens is when open: designed for a lens 120 units tall over an option of 80.
      const unit = (size.h - 2 * PILL_OVER) / 80
      const width = size.w + 2 * PAD.x
      const height = size.h + PAD.top + PAD.bottom
      const at = restAt()
      return {
        left: -PAD.x,
        top: -PAD.top,
        width,
        height,
        unit,
        cx: PAD.x + lens.x,
        cy: PAD.top + size.h / 2,
        hx: lens.w / 2,
        hy: h / 2,
        radius: 999,
        bodyX: 0,
        face: lensGlass === 'frosted' ? faceOf(lensGlass, lens.w, h, host.dataset.glassTone === 'dark') : undefined,
        bevel: 62 * SHADE,
        shadow: 0.12,
        shadowSoftness: 34 * SHADE,
        shadowOffset: 22 * SHADE,
        cursorLight: true,
        pointerLight: true,
        strength: Math.max(up, 1e-4),
        color: surface,
        surface,
        edgeClear: 0,
        refraction: {
          paint: (back, front) => {
            const dpr = dprNow()
            if (dpr !== paintedDpr) {
              paintedDpr = dpr
              page.stale = labels.stale = true
            }
            const repaintLabels = labels.stale
            if (page.stale || options.live()) takePage()
            if (labels.stale) takeLabels()
            back.translate(PAD.x, PAD.top)
            const { w, h: tall } = size
            // The page and the bar's glass are not stretched with the host: undone here, as on the bar's own canvas.
            back.save()
            back.translate(w / 2, tall / 2)
            back.scale(1 / bar.sx, 1 / bar.sy)
            back.translate(-w / 2, -tall / 2)
            back.drawImage(page.canvas, -bar.x - PAD.x - ROOM, -bar.y - PAD.bottom - ROOM, w + 2 * (PAD.x + ROOM), tall + 2 * (PAD.bottom + ROOM))
            const glass = backdrop
            if (glass && glass !== canvas && glass.width > 1) back.drawImage(glass, parseFloat(glass.style.left), parseFloat(glass.style.top), parseFloat(glass.style.width), parseFloat(glass.style.height))
            back.restore()
            if (up < 1) {
              back.globalAlpha = 1 - up
              back.fillStyle = pillColor
              back.beginPath()
              back.roundRect(lens.x - lens.w / 2, (tall - h) / 2, lens.w, h, Math.min(lens.w, h) / 2)
              back.fill()
              back.globalAlpha = 1
            }
            // The labels are bent by themselves: the lens magnifies them, and not the bar.
            front.translate(PAD.x, PAD.top)
            front.drawImage(labels.canvas, 0, 0, w, tall)
            // Bar motion changes the backdrop transform, not the label pixels.
            if (!repaintLabels) return 'back'
          },
          refract: 0,
          magnify: 0,
          dispersion: 0,
          tab: { lift: Math.max(up, 1e-4), size: f.size, zoom: 1 + TAB_BAR.magnify * f.size, dark: host.dataset.glassTone === 'dark' },
          blurCenter: 0,
          blurEdge: 0,
          frost: 0,
        },
        // What the lens's rim mirrors: the page around the bar.
        reflection: {
          height: size.h,
          paint: (around, reach) => {
            drawAround(around, document.body, { left: at.left - PAD.x, top: at.top - PAD.top, width, height }, reach, {
              skip: (el) => el === canvas || el.hasAttribute('data-glass-skip'),
              onStale: again,
            })
          },
        },
        screenX: at.left + bar.x + size.w / 2 + (lens.x - size.w / 2) * bar.sx,
        screenY: at.top + bar.y + size.h / 2,
      }
    },
    lost: () => {
      lost = true
      motion.release(false)
      stop()
    },
  }

  const select = (i: number) => {
    if (motion.held) return
    if (i < 0) {
      if (now) stop()
      return
    }
    if (i === motion.selected) return
    if (lost || reduced.matches || !view.visible) {
      motion.rest(i)
      if (now) stop()
      return
    }
    if (!now) {
      // Still until now: the bar may have changed size since it last moved.
      size = measure()
      motion.layout(size)
      motion.rest(motion.selected)
    }
    labels.stale = true
    motion.select(i)
    run()
  }

  const invalidate = () => {
    page.stale = labels.stale = true
    if (now) again()
  }
  const resize = () => {
    size = measure()
    motion.layout(size)
    if (!now) motion.rest(Math.max(0, chosen()))
    invalidate()
  }
  const onScroll = () => {
    if (!now) return
    page.stale = true
    again()
  }
  const io = new IntersectionObserver((entries) => {
    view.visible = entries[entries.length - 1].isIntersecting
    engine.wake()
  })
  io.observe(track)
  const ro = new ResizeObserver(resize)
  ro.observe(track)
  // Slot content, text and icons can change without a resize. Ignore the
  // canvas and pill styles that the spring writes on every frame.
  const mo = new MutationObserver(records => {
    for (const record of records) {
      if (record.target === canvas || record.target === pill) continue
      if (record.type === 'attributes' && track.contains(record.target) && !(record.target instanceof SVGElement)
        && !['class', 'style', 'src'].includes(record.attributeName ?? '')) continue
      if (record.target === document.documentElement) page.stale = true
      invalidateIcon(record.target)
      labels.stale = true
    }
    if (now && labels.stale) again()
  })
  mo.observe(track, { subtree: true, childList: true, characterData: true, attributes: true })
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme', 'lang'] })
  mo.observe(host, { attributes: true, attributeFilter: ['class', 'data-glass-tone', 'data-mode', 'data-surface'] })
  host.addEventListener('glass-refresh', invalidate)
  addEventListener('scroll', onScroll, { passive: true, capture: true })
  document.fonts?.addEventListener('loadingdone', invalidate)
  engine.add(view)
  engine.prepare()
  stretchGlass(host, 1, 1, STRETCH)

  return {
    select, resize, invalidate,
    press(index: number, x: number, y: number, geometry: TabBarSize) {
      if (lost || reduced.matches || !view.visible) return
      if (!now) {
        size = geometry
        motion.layout(size)
        motion.rest(Math.max(0, chosen()))
      }
      if (!motion.press({ x, y }, index)) return
      invalidate()
      run()
    },
    move(x: number, y: number, index: number) {
      if (motion.held) motion.move({ x, y }, index)
    },
    release(commit: boolean) {
      if (!motion.held) return
      motion.release(commit)
      run()
    },
    dispose() {
      cancelSnapshots(invalidatePage, again)
      disposed = true
      stop()
      engine.remove(view)
      io.disconnect()
      ro.disconnect()
      mo.disconnect()
      host.removeEventListener('glass-refresh', invalidate)
      removeEventListener('scroll', onScroll, { capture: true })
      document.fonts?.removeEventListener('loadingdone', invalidate)
    },
  }
}
