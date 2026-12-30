<script setup lang="ts">
// Liquid Glass UI, MIT. The drawing, geometry and event handling come from glass-layer.tsx at 476bd84.
import { computed, onMounted, shallowRef, watch } from 'vue'
import { createAdapting, readLevels } from './glass-adapt'
import { FROSTED, PANEL_DARK, faceOf, frameOf, labelsOn, useGlassSurface } from './glass-surface'
import { cancelSnapshots, drawAround, drawDom } from './dom-snapshot'
import { SnapshotRecord } from './snapshot-record'
import { emptyCanvas } from './offscreen'
import {
  BUD, DESIGN_HEIGHT, MIRROR, PULL, SPRINGS, clamp, cohesionSoftness, getGlassEngine,
  lerp, mixRgb, rgbCss, smooth, stepSpring, surfaceColorOf, tempoOf,
  type GlassView, type Rgb, type Spring,
} from './engine'
import { installGlassStyles, whenSettled, layerMotion, layerRedraws, stretchOf, trackedLayers, type GlassLayerProps } from './layer'

const { PRESS_SCALE, HOVER_SCALE, HOVER_GROW, MAX_GROW_PX, DROPLET_GAP, PULSE,
  NOD_AT, PULSE_KICK, PULSE_BEND, SETTLE, GROW, GROW_WIDE, lightOf } = layerMotion
const props = withDefaults(defineProps<GlassLayerProps>(), {
  material: 'clear', droplet: 'none', live: false,
  slack: 0, disabled: false, swell: true, pull: true,
})
const inherited = useGlassSurface()
const kind = computed(() => props.material === 'clear' ? props.surface ?? inherited.value : 'liquid')
const look = computed(() => kind.value === 'frosted' || kind.value === 'clear' ? props.look : undefined)
const covers = computed(() => kind.value === 'liquid' && props.tint == null && props.blur == null && props.optics?.dark?.tint == null)
const OVER_TEXT = { tint: 0.85, blur: 3, in: 14, out: 7, after: 500 }
const READ_EVERY = 200
const canvasRef = shallowRef<HTMLCanvasElement>()
const roomX = computed(() => Math.max(0, typeof props.slack === 'number' ? props.slack : (props.slack.x ?? 0)))
const roomY = computed(() => Math.max(0, typeof props.slack === 'number' ? props.slack : (props.slack.y ?? 0)))
const fixedWidth = computed(() => typeof props.slack === 'object' && !!props.slack.fixedWidth)
let poke: (() => void) | null = null
let pulseLayer: (() => void) | null = null
let nodLayer: (() => void) | null = null

onMounted(installGlassStyles)
watch([kind, look, () => props.darkSurface, () => props.floating, () => props.droplet, () => props.tint, () => props.blur, () => props.optics, () => props.restHeight], () => poke?.(), { flush: 'post' })
watch(() => props.droplet, (state, previous) => {
  if (previous !== 'none' && state !== 'none') nodLayer?.()
}, { flush: 'post' })
watch(() => props.pulse, () => pulseLayer?.(), { flush: 'post' })

watch(() => [
  canvasRef.value, props.material, props.backdrop, props.live,
  roomX.value, roomY.value, fixedWidth.value, props.except, props.trigger,
  props.disabled, props.swell, props.pull,
] as const, ([canvas, material, backdrop, live, roomX, roomY, fixedWidth, except, trigger, disabled, swell, pull], _, onCleanup) => {
    const host = canvas?.parentElement
    const ctx = canvas?.getContext('2d')
    const engine = disabled ? null : getGlassEngine()
    if (!canvas || !host || !ctx || !engine) return

    const group = host.closest('[data-glass-share-layout]')
    const shareLayout = group?.getAttribute('data-glass-share-layout') === 'live-styles' ? group : !!group
    const clear = material === 'clear'
    let followedRect: DOMRect | undefined
    const tracksViewport = clear && !live && host.hasAttribute('data-glass-viewport')
    const margin = MIRROR.reachMax + 32
    let w = 0
    let h = 0
    let hasDroplet = false
    /** The host's own corner radius in px; null = a pill. */
    let corner: number | null = null
    /** Its four corners where they differ (top left, top right, bottom right, bottom left), in px; null = all `corner`. */
    let corners: [number, number, number, number] | null = null
    let surface: Rgb = [1, 1, 1]
    // Colours come from the host's own CSS (rest, hover, selected…) and cross-fade.
    let color: [Rgb, Rgb] = [
      [1, 1, 1],
      [1, 1, 1],
    ]
    let border: [Rgb, Rgb] | null = null
    /** Clear glass: opacity of the optional rim line (GlassOptics). */
    let borderAlpha = 1
    /** Clear glass: the optional outline on its very edge (GlassOptics). */
    let outline: { color: Rgb; alpha: number } | null = null
    /** Text contrast follows the resolved colour. Panel defaults follow the page. */
    let darkGlass = false
    let darkOptics = false
    /** Only the new panel defaults follow page brightness. Other cards use their tint. */
    let darkPanel: boolean | undefined
    let colorT = 1
    let unpaintable = false
    let sampled = false
    let pressed = false
    let hovered = false
    let ready = false
    const page = {
      canvas: emptyCanvas(),
      ctx: null as CanvasRenderingContext2D | null,
      record: undefined as SnapshotRecord | undefined,
      key: '',
      at: 0,
      stale: true,
      /** The surface colour the picture was last filled with. */
      fill: '',
      // Where the glass and the page were when the picture was taken, and what the walk found:
      // elements pinned to the viewport, and whether everything else scrolls as one piece.
      size: '',
      lx: 0,
      ly: 0,
      sx: 0,
      sy: 0,
      pinned: [] as Element[],
      /** Those of them the glass touched when the picture was taken, the only ones painted into it, and where, measured from the glass's place then. */
      painted: [] as Element[],
      pins: [] as { left: number; top: number; right: number; bottom: number }[],
      rigid: false,
      // A picture with room to spare (`slack`): how much each way (device px), the scale and offset
      // it was drawn at, and the part of the page it holds, measured from where the glass was.
      ex: 0,
      ey: 0,
      a: 1,
      d: 1,
      e: 0,
      f: 0,
      box: { left: 0, top: 0, right: 0, bottom: 0 },
      /** The size of the glass's canvas and the place the picture was read from, the last time it was. */
      read: '',
      /** A scroll asked for the frame being drawn: the page went by as one piece, nothing behind the glass changed. */
      scrolled: false,
      /** Last time a box scrolled under this glass. The picture follows that motion until it rests. */
      under: 0,
      followTimer: 0,
      timer: 0,
      /** The glass this one melted into when the picture was taken (COHESION): left out of it. */
      near: undefined as Element[] | undefined,
    }
    const press: Spring = { x: 0, v: 0 }
    const growX: Spring = { x: 0, v: 0 }
    const growY: Spring = { x: 0, v: 0 }
    const scale: Spring = { x: 1, v: 0 }
    const drop: Spring = { x: 0, v: 0 }
    // A row of droplets (more than one `data-glass-drop`): where each one rests, from the host's
    // centre, and its radius; how far the body pulls back for them; one spring each, and the
    // seconds since they were let out (BUD).
    let buds: { x: number; y: number; r: number; el: HTMLElement }[] = []
    /** What each droplet's element was last told (see `ride`). */
    const rode: string[] = []
    // A droplet's own element rides with it: where it is from its place, its size, how far out it is.
    const ride = (i: number, dx: number, size: number, out: number) => {
      const key = `${dx.toFixed(1)}|${size.toFixed(3)}|${out.toFixed(3)}`
      if (rode[i] === key) return
      rode[i] = key
      const style = buds[i].el.style
      style.setProperty('--glass-drop-x', `${dx.toFixed(1)}px`)
      style.setProperty('--glass-drop-size', size.toFixed(3))
      style.setProperty('--glass-drop-out', out.toFixed(3))
    }
    let budPull = 0
    let budClock = 0
    const budSprings: Spring[] = []
    /** How much the droplet is on its way in (0–1), eased: the bridge is held flat then (see the lens). */
    let closing = 0
    // A pulse: seconds of its swell left, and how much the content bends with it (0–1).
    let settle = 0
    /** A nod: seconds left of a hover's swell alone (the droplet splitting off or melting in). */
    let nod = 0
    /** A nod asked for while the droplet is still on its way in: it plays once the two are one body. */
    let nodDue = false
    const playNod = () => {
      nodDue = false
      // Hovered, the hover swell is at rest already: its springs are pushed instead (a pulse's push).
      if (hovered) {
        growX.v += PULSE_KICK.x
        growY.v += PULSE_KICK.y
      } else nod = PULSE
    }
    let bend = 0
    /** The swell the glass is settling at (0–1, eased): the content bends by what is beyond it, so it is even once the glass holds still. */
    let bendFrom = 0
    let bent = ''
    /** What this canvas carries to undo a pull's stretch of the host: its `scale`, and the point it is taken about. */
    let unstretched = ''
    let unstretchedAt = ''
    let stretchRoom = 0
    const setBend = (next: string) => {
      if (bent === next) return
      bent = next
      if (next) host.style.setProperty('--glass-bend', next)
      else host.style.removeProperty('--glass-bend')
    }
    const maxScale = () => 1 + (2 * MAX_GROW_PX) / Math.max(w, 1)
    const scrollPanel = host.closest<HTMLElement>('[data-glass-scroll="settled"]')
    // An opaque panel can supply the whole picture while the glass stays inside it.
    const snapshotRoot = (r: DOMRect) => {
      if (backdrop) return host.closest(backdrop) ?? document.body
      const root = host.closest('[data-glass-snapshot-root]')
      if (!root) return document.body
      // A control crossing a sheet edge while scrolling or being pulled still
      // sits on the sheet. Falling back to the page would expose unblurred text.
      if (root.getAttribute('data-glass-snapshot-root') === 'isolated') return root
      const b = root.getBoundingClientRect()
      return r.left >= b.left && r.top >= b.top && r.right <= b.right && r.bottom <= b.bottom ? root : document.body
    }
    let dyed: { color: Rgb; alpha: number } | undefined
    /** How far the glass has taken its cover over text (0–1), and where that is going (null = no picture of the page yet). */
    let cover = 0
    let covering: 0 | 1 | null = null
    let letGo = 0
    const overText = (text: boolean) => {
      if (text || covering === null) {
        clearTimeout(letGo)
        letGo = 0
        // (The first picture of the page: the glass appears as it should be.)
        if (covering === null) cover = text ? 1 : 0
        if (covering !== (text ? 1 : 0) && (text || covering !== null)) view.dirty = true
        covering = text ? 1 : 0
        if (text) engine.wake()
      } else if (covering && !letGo) {
        letGo = window.setTimeout(() => {
          letGo = 0
          covering = 0
          engine.wake()
        }, OVER_TEXT.after)
      }
    }
    // Glass that answers what lies behind it (GlassLook.adaptive): it reads its own picture of the
    // page when it has taken one, a few times a second at most, and settles into what it read.
    let adapting: ReturnType<typeof createAdapting> | null = null
    let adaptingAs = ''
    let readAt = 0
    let readLater = 0
    /** It moved on the last frame, or has just read something: the next one shows it. */
    let answered = false
    const readPage = (at: { x: number; y: number; a: number; d: number }) => {
      clearTimeout(readLater)
      const now = performance.now()
      const wait = readAt + READ_EVERY - now
      if (wait > 0) {
        readLater = window.setTimeout(() => readPage(at), wait)
        return
      }
      readAt = now
      const levels = adapting && readLevels(page.canvas, { x: at.x, y: at.y, w: w * at.a, h: h * at.d }, at.a, page.fill)
      if (!levels || !adapting?.read(levels)) return
      answered = true
      view.dirty = true
      engine.wake()
    }
    /** The tone its labels go by: what it reads (clear glass), or what a strong colour calls for. */
    const setTone = () => {
      const called = dyed && labelsOn(dyed.color, dyed.alpha)
      const tone = called ? (called === 'light' ? 'dark' : 'light') : (adapting?.tone() ?? (darkGlass ? 'dark' : 'light'))
      if (host.dataset.glassTone !== tone) host.dataset.glassTone = tone
    }
    const view: GlassView = {
      get flash() { return props.flash },
      canvas,
      ctx,
      dirty: true,
      reuseWhileLinking: true,
      visible: false,
      releaseOffscreen: () => {
        cancelSnapshots(invalidatePage, dirty, refreshWhenStill)
        clearTimeout(readLater)
        clearTimeout(page.timer)
        clearTimeout(page.followTimer)
        page.timer = page.followTimer = page.under = 0
        page.stale = true
        page.key = page.size = page.read = ''
        page.record = undefined
        page.near = view.near = undefined
        page.pinned = []
        page.painted = []
        page.pins = []
        page.canvas.width = page.canvas.height = 0
      },
      // What this glass is, for the light of a press (see GLOW in engine.ts): one that swells is a
      // button and takes the flash of a press; one that holds still (a card) is a surface.
      button: swell,
      // A button is pulled after the pointer that holds it (PULL); glass that holds still (a card) is not.
      pull: pull && swell,
      // A floating bar drives its own scale. A button's pull driver would
      // replace the bar's stretch factors just before sampling the backdrop.
      grow: props.floating && !swell ? undefined : 1,
      step: (dt, still) => {
        const to = covering ?? 0
        const veiling = cover !== to
        if (veiling) {
          cover += (to - cover) * Math.min(1, dt * (to ? OVER_TEXT.in : OVER_TEXT.out))
          if (still || Math.abs(to - cover) < 0.004) {
            cover = to
            view.dirty = true
          }
        }
        const answering = !!adapting?.step(dt, still)
        if (adapting && (answering || answered)) {
          setTone()
          view.dirty = true
        }
        answered = answering
        // A panel in transit already animates its entire inert preview.
        if (still || scrollPanel?.inert) {
          press.x = growX.x = growY.x = press.v = growX.v = growY.v = 0
          drop.x = hasDroplet && props.droplet === 'apart' ? 1 : 0
          drop.v = 0
          for (const b of budSprings) {
            b.x = drop.x
            b.v = 0
          }
          closing = drop.x ? 0 : 1
          bendFrom = hovered ? 1 : 0
          settle = nod = bend = 0
          nodDue = false
          setBend('')
          scale.x = 1
          if (view.grow !== undefined) view.grow = 1
          if (colorT !== 1) view.dirty = true
          colorT = 1
          return false
        }
        const greeting = settle > 0
        settle = Math.max(0, settle - dt)
        const nodding = nod > 0
        nod = Math.max(0, nod - dt)
        const hov = hovered || greeting || nodding ? 1 : 0
        // A pulse swells the glass as a press does, on top of the hover.
        // (A pointer that holds the glass to pull it keeps it pressed outside it too.)
        const down = pressed || (swell && view.held === true) || greeting
        const target = down ? Math.min(PRESS_SCALE, maxScale()) : hov ? Math.min(HOVER_SCALE, maxScale()) : 1
        const a = stepSpring(press, down ? 1 : 0, SPRINGS.press, dt)
        const b = stepSpring(growX, hov, SPRINGS.hoverX, dt)
        const c = stepSpring(growY, hov, SPRINGS.hoverY, dt)
        const d = stepSpring(scale, target, SPRINGS.press, dt)
        const apart = props.droplet === 'apart' && view.visible && !pressed
        const row = buds.length > 0
        let e = hasDroplet ? stepSpring(drop, apart ? 1 : 0, row ? (apart ? SPRINGS.budBody : SPRINGS.budIn) : apart ? SPRINGS.dropletOut : SPRINGS.dropletIn, dt) : false
        // The row: the body pulls back first, then the droplets come out, one a moment after the other.
        budClock = row && apart ? budClock + dt : 0
        for (let i = 0; i < buds.length; i++) {
          const out = apart && budClock >= BUD.wait + (i ? BUD.lead + (i - 1) * BUD.stagger : 0)
          if (stepSpring((budSprings[i] ??= { x: 0, v: 0 }), out ? 1 : 0, out ? SPRINGS.budOut : SPRINGS.budIn, dt) || (apart && !out)) e = true
        }
        closing = clamp(closing + (apart ? -1 : 1) * dt * 12)
        if (nodDue && (apart || drop.x < NOD_AT)) playNod()
        // The content follows the glass while the pulse lasts, and lets go as it settles.
        bend = clamp(bend + ((greeting ? 1 : 0) - bend) * Math.min(1, dt * (greeting ? PULSE_BEND.in : PULSE_BEND.out)))
        if (!greeting && bend < 0.004) bend = 0
        bendFrom = clamp(bendFrom + (hov - bendFrom) * Math.min(1, dt * (hov > bendFrom ? PULSE_BEND.even : PULSE_BEND.back)))
        const by = bend * PULSE_BEND.amount * 2 * HOVER_GROW
        setBend(bend ? `${(1 + (by * (growX.x - bendFrom) * h) / Math.max(w, 1)).toFixed(4)} ${(1 + by * (growY.x - bendFrom)).toFixed(4)}` : '')
        // The engine writes the host's scale: this, times the stretch of a pull.
        if (view.grow !== undefined) view.grow = scale.x
        const fading = 1 - colorT > 0.004
        colorT = fading ? colorT + (1 - colorT) * Math.min(1, dt * 14) : 1
        return a || b || c || d || e || greeting || nodding || nodDue || bend > 0 || fading || veiling || answering || (clear && live && view.visible)
      },
      lens: (refresh) => {
        if (page.record?.waiting) {
          // The preceding walk ended without a completed draw.
          page.record = undefined
          page.read = ''
          page.stale = true
        }
        if (refresh) {
          w = host.offsetWidth
          h = host.offsetHeight
          // The glass takes the host's corners (`rounded-lg`); round enough is a pill.
          const style = getComputedStyle(host)
          const pxOf = (rounding: string) => (rounding.endsWith('%') ? (Math.min(w, h) * parseFloat(rounding)) / 100 : parseFloat(rounding) || 0)
          const px = pxOf(style.borderTopLeftRadius)
          corner = px >= Math.min(w, h) / 2 - 0.5 ? null : px
          // A host whose corners differ (`rounded-t-2xl`) keeps each its own.
          const four: [number, number, number, number] = [px, pxOf(style.borderTopRightRadius), pxOf(style.borderBottomRightRadius), pxOf(style.borderBottomLeftRadius)]
          corners = corner !== null && four.some((r) => Math.abs(r - px) > 0.01) ? four : null
          // The droplet: a direct child marked `data-glass-drop`, laid out by its owner at the end.
          const had = hasDroplet
          const marked = props.droplet === 'none' ? [] : ([...host.children].filter((c) => c.hasAttribute('data-glass-drop')) as HTMLElement[])
          hasDroplet = marked.length > 0
          // More than one is a row (BUD): each rests where its own element is laid out, the nearest first.
          buds =
            marked.length > 1
              ? marked
                  .map((el) => ({ x: el.offsetLeft + host.clientLeft + el.offsetWidth / 2 - w / 2, y: el.offsetTop + host.clientTop + el.offsetHeight / 2 - h / 2, r: el.offsetWidth / 2, el }))
                  .sort((a, b) => a.x - b.x)
                  .slice(0, 4)
              : []
          // The body ends as far before the first droplet as the droplets are from each other.
          rode.length = 0
          budPull = buds.length ? Math.max(0, w / 2 - (buds[0].x - buds[0].r - Math.max(0, buds[1].x - buds[1].r - buds[0].x - buds[0].r))) : 0
          // Springs step before shapes are read: one more frame lets the droplet start moving.
          if (hasDroplet !== had) engine.wake()
          const s = engine.resolveColor(surfaceColorOf(host.parentElement))
          surface = [s[0], s[1], s[2]]
          if (clear) {
            const o = props.optics
            const luminance = 0.2126 * surface[0] + 0.7152 * surface[1] + 0.0722 * surface[2]
            // Yours first; on a dark page, the dark glass's own colour before plain black.
            const custom = o?.tintColor || getComputedStyle(host).getPropertyValue('--glass-tint').trim() || (luminance > 0.5 ? '' : (o?.dark?.tintColor ?? ''))
            const t = custom ? engine.resolveColor(custom) : null
            const tc: Rgb = t ? [t[0], t[1], t[2]] : luminance > 0.5 ? [1, 1, 1] : [0, 0, 0]
            // Light or dark glass: lets the host pick a readable text colour (data-[glass-tone=…]:).
            darkPanel = host.hasAttribute('data-glass-panel-gray') ? luminance <= 0.5 : undefined
            const tintLuminance = 0.2126 * tc[0] + 0.7152 * tc[1] + 0.0722 * tc[2]
            // Keep the original dark-colour overrides on light pages. A custom
            // dark tint there must not switch a frosted face to a clear one.
            darkOptics = darkPanel === true || tintLuminance <= 0.5
            // A transparent white tint on a dark panel still needs light ink.
            darkGlass = darkPanel
              ? lerp(luminance, tintLuminance, clamp(o?.dark?.tint ?? PANEL_DARK.controls.tint)) <= 0.5
              : tintLuminance <= 0.5
            const appearance = look.value
            const c = appearance?.color ? engine.resolveColor(appearance.color) : null
            dyed = c ? { color: [c[0], c[1], c[2]], alpha: c[3] } : undefined
            const as = appearance?.adaptive ? `${kind.value}:${darkGlass}` : ''
            if (as !== adaptingAs) {
              adaptingAs = as
              adapting = as ? createAdapting(kind.value === 'clear', darkGlass) : null
              page.stale = true
              readAt = 0
            }
            setTone()
            color = [tc, tc]
            // An optional line just inside the rim.
            const line = darkOptics ? { ...o, ...o?.dark } : o
            const bc = line?.borderColor && (line.borderAlpha ?? 0) > 0 ? engine.resolveColor(line.borderColor) : null
            border = bc ? [[bc[0], bc[1], bc[2]], [bc[0], bc[1], bc[2]]] : null
            borderAlpha = bc ? clamp((line?.borderAlpha ?? 0) * bc[3]) : 1
            const oc = (line?.outlineAlpha ?? 0) > 0 ? engine.resolveColor(line?.outlineColor || '#000000') : null
            outline = oc ? { color: [oc[0], oc[1], oc[2]], alpha: clamp((line?.outlineAlpha ?? 0) * oc[3]) } : null
            colorT = 1
            sampled = true
          } else {
            // Read the host's own fill and border with the glass briefly lifted.
            const had = 'glassReady' in host.dataset
            const transition = host.style.transition
            host.style.transition = 'none'
            if (had) delete host.dataset.glassReady
            const st = getComputedStyle(host)
            const fill = engine.resolveColor(st.backgroundColor)
            const bw = st.borderTopStyle === 'solid' ? parseFloat(st.borderTopWidth) || 0 : 0
            const bc = engine.resolveColor(st.borderTopColor)
            const cannot = st.backgroundImage !== 'none' || (st.borderTopStyle !== 'solid' && st.borderTopStyle !== 'none')
            if (had) {
              host.dataset.glassReady = ''
              void getComputedStyle(host).backgroundColor
            }
            host.style.transition = transition
            const next = mixRgb(surface, [fill[0], fill[1], fill[2]], fill[3])
            // A tinted input can be dark on a light page and vice versa.
            if (host.hasAttribute('data-glass-input')) {
              const tone = labelsOn(next, 1) === 'light' ? 'dark' : 'light'
              if (host.dataset.glassTone !== tone) host.dataset.glassTone = tone
            }
            const nextBorder: Rgb | null = bw > 0 && bc[3] > 0.02 ? mixRgb(next, [bc[0], bc[1], bc[2]], bc[3]) : null
            unpaintable = cannot || (fill[3] < 0.02 && !nextBorder)
            const now = sampled ? mixRgb(color[0], color[1], colorT) : next
            const nowBorder = sampled && border ? mixRgb(border[0], border[1], colorT) : (nextBorder ?? next)
            const changed = sampled && (now.some((v, i) => Math.abs(v - next[i]) > 0.004) || !!border !== !!nextBorder)
            color = [now, next]
            border = nextBorder ? [nowBorder, nextBorder] : null
            colorT = changed ? 0 : 1
            sampled = true
            if (changed) engine.wake()
          }
        }
        if (w < 2 || h < 2) return null
        if (unpaintable) {
          if (ready) {
            ready = false
            delete host.dataset.glassReady
          }
          return null
        }
        // The host itself is scaled; the glass inside the canvas is divided by that scale.
        const p = clamp(press.x, -0.12, 1.15)
        const s = Math.max(0.5, scale.x)
        const k = lerp(1, Math.min(PRESS_SCALE, maxScale()), p) / s
        const grow = (h * HOVER_GROW) / s
        const row = buds.length > 0
        const t = hasDroplet ? clamp(drop.x, 0, row ? 1.2 : 1.06) : 0
        const pull = row ? budPull * t : h * (1 + DROPLET_GAP) * t
        // The glass is shaded for this height: its own, or the one it has at rest (`restHeight`).
        const sh = Math.max(1, props.restHeight ?? h)
        const hy = (h / 2) * k + grow * growY.x
        // Swollen, the droplet's end sits a little off the body's. It joins it as the two
        // become one, or the end would jump when the droplet goes (the spring's last
        // ripple brings it back for a moment).
        const dropX = (w / 2 - h / 2) * k + grow * lerp(growX.x - growY.x, growX.x * 0.5, smooth(0, 0.15, t))
        // The canvas keeps 8px beside the glass and 10px above it, and more whenever the glass
        // swells past that (a push while it is already swollen): its end is never cut off.
        // A row's droplets rest inside the host; the canvas keeps room for the furthest one's swing past its place.
        const swing = row ? Math.ceil((buds[buds.length - 1].x - (w / 2 - budPull)) * BUD.overshoot) + 2 : 0
        const reach = Math.max((w / 2) * k + grow * growX.x, !row && t > 0.001 ? dropX + hy : 0)
        // A pull stretches the host. That stretch is undone on this canvas and drawn by the glass
        // itself: it stays a pill with round ends, as long and as thin as the pull makes it, and
        // bends what really lies behind it (not a picture of it, pulled out of shape with the host).
        const px = view.pulled?.sx ?? 1
        const py = view.pulled?.sy ?? 1
        // Room for the longest a pull can make it, taken once: a canvas that changed size on
        // every frame of a pull would be painted from scratch each time.
        const most = stretchRoom > 0 ? stretchRoom : px === 1 && py === 1 ? 0 : Math.max(w, h) <= PULL.smallUntil ? PULL.smallStretchMax : PULL.stretchMax
        // A button also keeps room for its side of a bridge to glass it melts into (COHESION).
        const melt = swell ? Math.ceil(cohesionSoftness(h) / 4) + 3 : 0
        // A drop shadow tuned softer or further than the kit's own (GlassOptics) needs more room
        // below and beside the glass; the kit's own keeps the room it always had.
        const tuned = props.optics
        const surfaceKind = (darkPanel ?? darkGlass) ? props.darkSurface ?? kind.value : kind.value
        const face = surfaceKind === 'liquid' ? undefined : faceOf(surfaceKind, w, sh, darkGlass, props.floating, look.value?.amount)
        if (face && look.value) {
          face.squircle = true
          face.tint = dyed
          adapting?.apply(face, dyed && labelsOn(dyed.color, dyed.alpha))
        }
        const frame = !face && tuned?.frame ? frameOf(darkOptics) : undefined
        const room = face ? Math.ceil(2.5 * Math.max(FROSTED.frost, face.frost ?? 0, face.shadow.sigma)) + 2 : frame ? (fixedWidth ? 14 : 26) : 0
        const cast = (tuned?.shadow ?? 1) > 0
        const softly = (swell ? 34 : 34 * 0.6) * Math.max(0.05, tuned?.shadowSoftness ?? 1) * 1.5
        const below = ((swell ? 22 : 22 * 0.5) * Math.max(0, tuned?.shadowOffset ?? 1) * 1.6 + softly) / DESIGN_HEIGHT
        const beside = cast && (tuned?.shadowSoftness ?? 1) > 1 ? Math.ceil((sh * softly) / DESIGN_HEIGHT) + 8 : 0
        // A bezel (see GlassOptics.bendMode): its bevel's width and the pull at the very edge, in px.
        const bevelWidth = tuned?.bendMode !== 'bezel' ? 0 : tuned.bendDepth === undefined ? Math.min(0.3 * Math.min(w, h), 36) : (clamp(tuned.bendDepth) * Math.min(w, h)) / 2
        const bezel = bevelWidth > 0 ? { depth: bevelWidth, bend: (tuned?.refraction ?? 2) * 0.5 * bevelWidth, zoom: tuned?.zoom, split: 0.2 * Math.max(0, tuned?.dispersion ?? 0.6), shine: tuned?.rimShine } : undefined
        // (One that bends the other way reads the page past its own edge: room for that.)
        const outward = bezel && bezel.bend < 0 ? Math.ceil(-bezel.bend) + 2 : 0
        const besideFor = (stretch: number) => Math.max(8, room, Math.ceil(reach * (1 + stretch) - w / 2 + 2), melt, swing, beside, outward)
        const aboveFor = (stretch: number) => Math.max(10, room, Math.ceil(hy * (1 + stretch) - h / 2 + 2), melt, Math.ceil(beside / 3), outward)
        const padX = besideFor(most)
        const above = aboveFor(most)
        // Below the glass the canvas keeps room for its drop shadow. Glass that casts none (a card:
        // its shadow is CSS) needs no more there than above it, and a canvas that much smaller is
        // that much less to paint, upload, shade and copy on every frame.
        const padBottom = Math.max(face ? room + face.shadow.y : !cast ? above : Math.round(sh * Math.max(0.8, below + 0.08) + 4) + (beside ? 8 : 0), outward)
        // Glass that grows keeps its canvas to steps of GROW: the rest of a step is spare room above it.
        const padTop = above + (roomX > 0 || roomY > 0 ? (GROW - ((Math.ceil(h) + above + padBottom) % GROW)) % GROW : 0)
        // Glass that grows sideways keeps its canvas's width to steps of GROW_WIDE: the rest of a step is spare room past its right edge.
        const spare = roomX > 0 && !fixedWidth ? (GROW_WIDE - ((Math.ceil(w) + 2 * padX) % GROW_WIDE)) % GROW_WIDE : 0
        const origin = `${padX + w / 2}px ${padTop + h / 2}px`
        const undo = px === 1 && py === 1 ? '' : `${(1 / px).toFixed(6)} ${(1 / py).toFixed(6)}`
        if (undo !== unstretched || (undo && origin !== unstretchedAt)) {
          canvas.style.transformOrigin = unstretchedAt = origin
          canvas.style.scale = unstretched = undo
        }
        const rect = followedRect ?? host.getBoundingClientRect()
        followedRect = undefined
        // The sheet translates over a stationary page. Include the area the
        // rim looks into, even at the top stop and during a slight overshoot.
        const left = tracksViewport ? Math.floor(rect.left - padX) - margin : 0
        const viewport = tracksViewport ? {
          x: rect.left - padX - left, y: rect.top - padTop + margin,
          width: w + 2 * (padX + margin), height: innerHeight + 2 * margin,
          stale: page.stale || left !== page.lx || scrollX !== page.sx || scrollY !== page.sy ||
            page.fill !== rgbCss(surface) || page.key !== document.documentElement.className,
        } : undefined
        const pc = clamp(press.x)
        const unit = sh / DESIGN_HEIGHT
        const bevel = lerp(DESIGN_HEIGHT * 0.42, 62, pc)
        // Square corners swell with the glass.
        const radius = corner === null ? 999 : corner * (hy / (h / 2))
        const each = corners ? (corners.map((r) => r * (hy / (h / 2))) as [number, number, number, number]) : undefined
        const { optics: o, tint: baseTint = 0.6, blur: baseBlur = 0 } = props
        const over = covers.value || face?.kitLight !== undefined ? cover : 0
        const tint = lerp(baseTint, Math.max(baseTint, OVER_TEXT.tint), over)
        const blur = lerp(baseBlur, Math.max(baseBlur, OVER_TEXT.blur), over)
        const own = clamp(darkOptics ? (o?.dark?.tint ?? (darkPanel ? PANEL_DARK.controls.tint : tint)) : tint)
        if (face?.kitLight !== undefined) face.kitLight = own
        // The engine scales the shadow with the light too; divide it back out, so they tune apart.
        const strength = Math.max(clamp(o?.light ?? 1, 0, 3), 1e-4)
        // The gooey bridge opens as the droplet leaves and closes once it has snapped.
        const bridge = h * 0.34 * py * smooth(0, 0.15, t) * (1 - smooth(0.8, 1, t))
        // On its way in, the droplet ends up inside the body's end, and a bridge that soft would
        // swell that end past the body (it grew, then shrank as the droplet went). There the
        // bridge only fills the dip between the two: the end stays as tall as the rest.
        const dip = Math.hypot(hy * py, (pull * k * px) / 2) - hy * py
        // A row: the first droplet swells where it belongs, as the body's end passes it; the others
        // leave its far side, small, and grow on the way to their own places. Their elements ride along.
        const droplets = !row
          ? undefined
          : buds.flatMap((b, i) => {
              const d = Math.min(budSprings[i]?.x ?? 0, 1 + BUD.overshoot)
              const size = lerp(BUD.seed, 1, smooth(0, Math.min(1, BUD.grown + i * BUD.grownStep), d))
              const x = lerp(lerp(buds[0].x, b.x, clamp(BUD.from)), b.x, d)
              ride(i, x - b.x, size, clamp(d))
              if (d <= 0.001) return []
              const soft = sh * BUD.softness * smooth(0, 0.15, d) * (1 - smooth(0.8, 1, d))
              // On its way in a droplet is let go of sooner: its bridge would swell the body's end.
              return [{ x, y: b.y, r: b.r * size, k: soft * (1 - 0.6 * closing) }]
            })
        return {
          // The canvas is placed against the padding box; the glass is measured on the border box.
          left: -padX - host.clientLeft,
          top: -padTop - host.clientTop,
          width: w + 2 * padX + spare,
          height: h + padTop + padBottom,
          // Keep the shadow's fade boundary fixed when a drag expands the canvas.
          room: most ? { x: padX - besideFor(0), top: above - aboveFor(0) } : undefined,
          unit,
          cx: padX + w / 2,
          cy: padTop + h / 2,
          hx: ((w / 2 - pull / 2) * k + grow * growX.x) * px,
          hy: hy * py,
          radius,
          corners: each,
          bodyX: (-pull / 2) * k * px,
          droplets,
          droplet:
            !row && t > 0.001
              ? {
                  x: dropX * px,
                  r: hy * py,
                  k: lerp(bridge, Math.min(bridge, 4 * dip), closing),
                }
              // A contracted droplet has zero radius. Keep its shader while it
              // is tucked in so the next press needs no new program.
              : hasDroplet && (swell || (face && !row)) && !droplets?.length ? { x: 0, r: 0, k: 0 } : undefined,
          // Shading bands deeper than a square corner would meet in diagonal seams: the bevel
          // stays within the corner, and the bend keeps the depth it has on a pill.
          bevel: (corner === null ? bevel : Math.min(bevel, (radius / unit) * 1.2)) * Math.max(0.05, o?.bevel ?? 1),
          band: corner === null || hasDroplet ? undefined : bevel * 0.35 * Math.max(0.05, o?.bendDepth ?? 1),
          shadow: (0.12 * lerp(0.55, 1, pc) * Math.max(0, o?.shadow ?? 1)) / strength,
          shadowSoftness: 34 * lerp(0.6, 1, pc) * Math.max(0.05, o?.shadowSoftness ?? 1),
          shadowOffset: 22 * lerp(0.5, 1, pc) * Math.max(0, o?.shadowOffset ?? 1),
          shadowFlush: o?.shadowFlush,
          strength,
          tune: o && {
            rim: o.rim,
            rimWidth: o.rimWidth,
            fresnel: o.fresnel,
            inner: o.inner,
            reflection: o.reflection,
            caustic: o.caustic,
            mirror: o.mirror,
            bendCurve: o.bendCurve,
            bendDepth: o.bendDepth,
            saturation: o.saturation,
            frostEdge: o.frostEdge,
          },
          color: mixRgb(color[0], color[1], colorT),
          border: border ? mixRgb(border[0], border[1], colorT) : undefined,
          borderAlpha: clear ? borderAlpha : undefined,
          borderWidth: clear ? o?.borderWidth : undefined,
          outline: clear && outline ? { ...outline, width: Math.max(0, o?.outlineWidth ?? 1) } : undefined,
          surface,
          edgeClear: 0.2,
          cursorLight: o?.cursorLight ?? true,
          face, frame,
          pointerLight: o?.pointerLight ?? true,
          // What the rim of clear glass mirrors: the page around it. Tinted glass mirrors nothing.
          reflection: !clear ? undefined : {
            height: sh,
            live,
            paint: (around, reach) => {
              const r = rect
              const box = { left: r.left + (r.width - w) / 2 - padX, top: r.top + (r.height - h) / 2 - padTop, width: w + 2 * padX + spare, height: h + padTop + padBottom }
              drawAround(around, snapshotRoot(r), box, reach, {
                shareLayout,
                skip: (el) => el === host || el.hasAttribute('data-glass-skip') || (!!except && el.matches(except)),
                onStale: dirty,
              })
            },
          },
          refraction: clear
            ? {
                viewport,
                // The default second parameter keeps this a single-layer painter.
                paint: (back, _front = back, reuse = false) => {
                  if (viewport) {
                    clearTimeout(page.timer)
                    page.stale = false
                    page.lx = left
                    page.sx = scrollX
                    page.sy = scrollY
                    page.fill = rgbCss(surface)
                    page.key = document.documentElement.className
                    drawDom(back, snapshotRoot(rect), {
                      origin: { left, top: -margin },
                      region: { left, top: -margin, right: left + viewport.width, bottom: viewport.height - margin },
                      skip: el => el === host || el.hasAttribute('data-glass-skip') || (!!except && el.matches(except)),
                      onStale: refreshWhenStill,
                    })
                    return
                  }
                  back.translate(padX, padTop)
                  const fill = rgbCss(surface)
                  const recoloured = fill !== page.fill
                  page.fill = fill
                  back.fillStyle = fill
                  back.fillRect(-padX, -padTop, w + 2 * padX + spare, h + padTop + padBottom)
                  const r = rect
                  const lx = r.left + (r.width - w) / 2
                  const ly = r.top + (r.height - h) / 2
                  const target = back.canvas
                  const key = `${target.width}:${target.height}:${Math.round(lx * 2)}:${Math.round(ly * 2)}:${Math.round(scrollX)}:${Math.round(scrollY)}`
                  const now = performance.now()
                  if (!page.ctx) page.ctx = page.canvas.getContext('2d')
                  if (!page.ctx) return true
                  const region = { left: lx - padX, top: ly - padTop, right: lx + w + padX, bottom: ly + h + padBottom }
                  // How far the glass has gone over the page since the picture was taken.
                  const dx = lx - page.lx + scrollX - page.sx
                  const dy = ly - page.ly + scrollY - page.sy
                  // Scrolling with the page, the glass keeps the same page behind it: the picture it has
                  // is still right. Not when something in it moves by itself, or is pinned to the
                  // viewport (a sticky header) and is in what the glass reads: in the page as it is
                  // now, or in the picture, where it was painted when that was taken.
                  // Without a scroll since, what is pinned is as still as the rest of the page: the
                  // picture is only short of a pinned element the glass has come to since (it holds
                  // those the glass touched when it was taken, and no other).
                  const touching = live ? [] : page.pinned.filter((el) => {
                    const b = el.getBoundingClientRect()
                    return b.width > 0 && b.height > 0 && b.right > region.left && b.left < region.right && b.bottom > region.top && b.top < region.bottom
                  })
                  const still = !live && (
                    scrollX === page.sx && scrollY === page.sy
                      ? touching.every((el) => page.painted.includes(el))
                      : page.rigid && !touching.length && !page.pins.some((b) => b.right > dx - padX && b.left < dx + w + padX && b.bottom > dy - padTop && b.top < dy + h + padBottom))
                  const rides = still && page.size === `${target.width}:${target.height}` && Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05
                  // A picture taken with room to spare (`slack`) still holds the page behind glass that
                  // has moved or grown since, as long as all the glass reads lies inside it: the same
                  // picture is read from where the glass now is. Under the same terms as a scroll.
                  // The page is still (that is what `slack` says), so the picture's age is not held
                  // against it: glass asked to draw again where it already was reads the one it has.
                  const at = back.getTransform()
                  const moved = key !== page.key
                  // (A twentieth of a px either way, as a scroll is given: glass with no room one way has not moved that way.)
                  const holds =
                    page.ex + page.ey > 0 &&
                    still &&
                    at.a === page.a &&
                    at.d === page.d &&
                    dx - padX > page.box.left - 0.05 &&
                    dy - padTop > page.box.top - 0.05 &&
                    dx + w + padX < page.box.right + 0.05 &&
                    dy + h + padBottom < page.box.bottom + 0.05
                  const byScroll = page.scrolled
                  page.scrolled = false
                  // A box scrolling under still glass (a carousel under its arrows) is not the page
                  // going by with the glass. The picture it already has shows the page where it was,
                  // so it is read again at the same pace as live glass until that scroll rests.
                  const following = page.under > 0 && now - page.under < 80
                  // Glass this one melts into (COHESION) is the same body now: the picture leaves it out.
                  if (page.near !== view.near) {
                    page.near = view.near
                    page.stale = true
                  }
                  // The page is re-painted when the glass moves over it, and at most every 120 ms otherwise.
                  // `live`, and a box scrolling under the glass, read it again every frame at 60 Hz,
                  // and every second or third frame on a faster display.
                  // Not while the page scrolls and the glass rides along (`carried`): nothing behind it
                  // changes then, and a picture every 120 ms of a scroll is a hitch every 120 ms on a
                  // phone. It takes one once the scroll has ended instead, for what the scroll brought in.
                  // (Glass inside its picture takes the next one where it comes to rest, or at once
                  // when the colour of the page itself has changed: a theme.)
                  const aged = now - page.at > (live || following ? 12 : 120)
                  const carried = rides && byScroll
                  // Room to spare only covers glass that moved over a still page. Content moving
                  // under it has left that picture, so the spare room is not reused.
                  const again = !!page.ctx && (page.stale || ((holds && !following) ? recoloured : (moved && !rides) || (aged && !carried)))
                  let record: SnapshotRecord | undefined
                  clearTimeout(page.timer)
                  page.timer = 0
                  if (page.ctx && again) {
                    page.stale = false
                    page.key = key
                    page.at = now
                    page.size = `${target.width}:${target.height}`
                    page.lx = lx
                    page.ly = ly
                    page.sx = scrollX
                    page.sy = scrollY
                    const rx = live ? 0 : roomX
                    const ry = live ? 0 : roomY
                    const ex = Math.round(rx * at.a)
                    const ey = Math.round(ry * at.d)
                    page.ex = ex
                    page.ey = ey
                    page.a = at.a
                    page.d = at.d
                    page.e = at.e
                    page.f = at.f
                    page.box = { left: -padX - rx, top: -padTop - ry, right: w + padX + rx, bottom: h + padBottom + ry }
                    const reach = { left: region.left - rx, top: region.top - ry, right: region.right + rx, bottom: region.bottom + ry }
                    if (page.canvas.width !== target.width + 2 * ex || page.canvas.height !== target.height + 2 * ey) {
                      page.canvas.width = target.width + 2 * ex
                      page.canvas.height = target.height + 2 * ey
                    }
                    const pc2 = page.ctx
                    pc2.setTransform(1, 0, 0, 1, 0, 0)
                    pc2.clearRect(0, 0, page.canvas.width, page.canvas.height)
                    pc2.setTransform(at.a, at.b, at.c, at.d, at.e + ex, at.f + ey)
                    // No recorder on the first paint, after a texture resize, on
                    // live media, or during the cooldown of a changing picture.
                    if (reuse && !live && !following) {
                      record = (page.record ??= new SnapshotRecord(pc2)).start()
                      record?.command(page.canvas.width, page.canvas.height, at.a, at.b, at.c, at.d, at.e, at.f, ex, ey,
                        padX, padTop, w + 2 * padX + spare, h + padTop + padBottom, document.documentElement.className)
                    } else page.record = undefined
                    const found = { pinned: [] as Element[], touched: false, loose: false, text: false, within: { left: lx, top: ly, right: lx + w, bottom: ly + h } }
                    drawDom(record?.context ?? pc2, snapshotRoot(r), {
                      shareLayout,
                      origin: { left: lx, top: ly },
                      region: reach,
                      // (What is pinned to the viewport is pictured where the glass itself is, not in the room around it.)
                      pinnedIn: region,
                      skip: (el) => el === host || el.hasAttribute('data-glass-skip') || !!view.near?.includes(el) || (!!except && el.matches(except)),
                      onStale: invalidatePage,
                      found,
                    })
                    if (covers.value || kind.value === 'hybrid') overText(found.text)
                    if (adapting) readPage({ x: at.e + ex, y: at.f + ey, a: at.a, d: at.d })
                    page.pinned = found.pinned
                    page.rigid = !found.loose
                    page.painted = []
                    page.pins = []
                    for (const el of found.touched ? found.pinned : []) {
                      const b = el.getBoundingClientRect()
                      if (!(b.width > 0 && b.height > 0 && b.right > region.left && b.left < region.right && b.bottom > region.top && b.top < region.bottom)) continue
                      page.painted.push(el)
                      page.pins.push({ left: b.left - lx, top: b.top - ly, right: b.right - lx, bottom: b.bottom - ly })
                    }
                  }
                  // Whole device pixels: the picture is not resampled on the way.
                  const kept = holds && !again
                  const ox = kept ? -Math.round(page.ex + page.a * dx + page.e - at.e) : -page.ex
                  const oy = kept ? -Math.round(page.ey + page.d * dy + page.f - at.f) : -page.ey
                  // The device canvas can grow by one pixel while its smaller
                  // frost texture rounds to the old size. The engine reuploads
                  // on that resize, so the painter must still supply the pixels.
                  const read = `${target.width}:${target.height}:${canvas.width}:${canvas.height}:${ox}:${oy}`
                  const shifted = read !== page.read
                  const carriedBack = reuse && !recoloured && !shifted
                  const unchanged = record?.finish(back, read, fill, carriedBack)
                  const changed = !carriedBack || (again && !unchanged)
                  if (changed) {
                    // A shifted read from the old page is a new texture, too.
                    if (!again) page.record = undefined
                    back.save()
                    back.setTransform(1, 0, 0, 1, 0, 0)
                    back.drawImage(page.canvas, ox, oy)
                    back.restore()
                  }
                  // Away from where the picture was taken, or asked to draw again with one that has
                  // aged: once the glass has been still for a moment it takes a picture of its own,
                  // where it rests. One glass at a time (SETTLE). A scroll is no reason for glass with
                  // room in its picture (the page is still by its own word); other glass that a scroll
                  // carried along takes one picture after it.
                  if (kept ? !rides || (!byScroll && now - page.at > SETTLE.after) : carried && aged && !again) {
                    whenSettled(
                      (timer) => (page.timer = timer),
                      () => {
                        page.stale = true
                        view.repaint = true
                        engine.wake()
                      },
                    )
                  }
                  // The same picture of the page, read from the same place as last time: the engine keeps its texture.
                  page.read = read
                  if (kept && shifted) layerMotion.markMoved(now)
                  return changed
                },
                refract: lerp(44, 37, pc) * Math.max(0, o?.refraction ?? 1),
                magnify: Math.max(0, o?.magnify ?? 0),
                dispersion: Math.max(0, o?.dispersion ?? 0.12),
                blurCenter: Math.max(0, o?.clearBlur ?? 0.35),
                blurEdge: Math.max(0, o?.clearBlurEdge ?? 2.2),
                frost: face ? 0 : own,
                blur: face ? (face.frost ?? FROSTED.frost) : blur,
                blurMix: o?.frostMix,
                radial: o?.bendMode === 'radial' ? 0.065 * Math.max(0, o?.refraction ?? 1) : undefined,
                bezel,
              }
            : undefined,
          screenX: rect.left + rect.width / 2,
          screenY: rect.top + rect.height / 2,
          // The host's scale on screen (its own and its ancestors'), without a pull's stretch, which the canvas undoes.
          scale: rect.width / Math.max(w * px, 1e-3),
        }
      },
      drawn: () => {
        page.record?.drawn()
        layerRedraws.get(canvas)?.()
        if (ready) return
        ready = true
        host.dataset.glassReady = ''
      },
      lost: () => {
        page.record = undefined
        page.stale = true
        ready = false
        delete host.dataset.glassReady
        // A lost engine cannot update its sampled tone on a later theme change.
        delete host.dataset.glassTone
        view.grow = 1
      },
    }

    const isDisabled = () => host.matches(":disabled, [aria-disabled='true']")
    const dirty = () => {
      view.dirty = true
      engine.wake()
    }
    const invalidatePage = () => { page.stale = true; dirty() }
    poke = invalidatePage
    // The nod: a hover's swell alone, for PULSE seconds. A droplet melting in swells once it is
    // in: pushed while it is still out, its end would stick out past the body's.
    nodLayer = () => {
      if (!swell || host.matches(':disabled')) return
      if (hasDroplet && props.droplet === 'merged' && drop.x >= NOD_AT) nodDue = true
      else playNod()
      dirty()
    }
    // The pulse (see `pulse`): the glass swells as under a hover and a press at once, and lets
    // go. Hovered, its hover swell is at rest already: those springs are pushed, so it wobbles.
    pulseLayer = () => {
      if (!swell || host.matches(':disabled')) return
      if (hovered) {
        growX.v += PULSE_KICK.x
        growY.v += PULSE_KICK.y
      }
      settle = Math.max(0, props.pulseHold ?? PULSE)
      // A button is lit as it swells, as by a press at its centre (the engine's rule, above GLOW).
      engine.light(view)
      dirty()
    }
    // (See `lightGlass`.)
    lightOf.set(host, () => {
      engine.light(view)
      dirty()
    })
    if (props.floating) stretchOf.set(host, (sx, sy, most) => {
      if (stretchRoom === most && view.pulled?.sx === sx && view.pulled.sy === sy) return
      if (stretchRoom !== most) view.dirty = true
      stretchRoom = most
      view.pulled = { x: 0, y: 0, sx, sy }
      view.repaint = true
      engine.wake()
    })
    const unlit = () => {
      lightOf.delete(host)
      stretchOf.delete(host)
    }
    const onDown = () => {
      if (!swell || isDisabled()) return
      pressed = true
      engine.wake()
    }
    const onUp = () => {
      pressed = false
      engine.wake()
    }
    const onEnter = (e: PointerEvent) => {
      if (!swell || e.pointerType !== 'mouse' || isDisabled()) return
      hovered = true
      dirty()
    }
    const onLeave = () => {
      pressed = false
      hovered = false
      dirty()
    }
    const target: HTMLElement = (trigger ? host.closest<HTMLElement>(trigger) : null) ?? host
    if (target !== host) view.pressArea = target
    target.addEventListener('pointerdown', onDown)
    target.addEventListener('pointerup', onUp)
    target.addEventListener('pointercancel', onUp)
    target.addEventListener('pointerenter', onEnter)
    target.addEventListener('pointerleave', onLeave)
    // A departing panel can carry its last painted canvases. Keep intersection
    // state separate so reversing the exit resumes drawing immediately.
    const panel = live ? null : host.parentElement?.closest('[data-glass-frozen]')
    let intersecting = false
    const updateVisibility = () => {
      view.visible = intersecting && panel?.getAttribute('data-glass-frozen') !== 'true'
      dirty()
    }
    const io = new IntersectionObserver((entries) => {
      intersecting = entries[entries.length - 1].isIntersecting
      updateVisibility()
    })
    io.observe(host)
    const ro = new ResizeObserver(() => {
      if (tracksViewport) page.stale = true
      dirty()
    })
    ro.observe(host)
    const refreshBackdrop = () => {
      page.stale = true
      view.repaint = true
      engine.wake()
    }
    const refreshWhenStill = () => {
      clearTimeout(page.timer)
      page.timer = window.setTimeout(refreshBackdrop, SETTLE.after)
    }
    // For a rigid translation only the texture coordinates move. ResizeObserver
    // still refreshes geometry, and the final sample picks up outlet scaling.
    const measure = (event: Event) => {
      const box = event instanceof CustomEvent && event.detail instanceof DOMRect ? event.detail : undefined
      if (!tracksViewport && (!box || !ready || Math.abs(box.width - w) >= 1 || Math.abs(box.height - h) >= 1)) {
        dirty()
        return
      }
      // A pure translation changes the backdrop but not corner radii or colors.
      if (box && !swell) {
        followedRect = box
        queueMicrotask(() => { followedRect = undefined })
      }
      if (!tracksViewport) view.around = 'changed'
      view.repaint = true
      engine.wake()
      if (tracksViewport && ready) refreshWhenStill()
    }
    trackedLayers.set(host, view)
    host.addEventListener('glass-measure', measure)
    // Content changes (label, selected state) re-check the droplet and colours.
    const mo = new MutationObserver(updateVisibility)
    if (panel) mo.observe(panel, { attributes: true, attributeFilter: ['data-glass-frozen'] })
    mo.observe(host, {
      childList: true,
      attributes: true,
      attributeFilter: ['class', 'disabled', 'aria-pressed', 'aria-checked', 'aria-selected', 'aria-expanded', 'data-state'],
    })
    // A scroll never changes the glass: sizes and colours are not read again. When it is the page
    // that scrolls, the glass and what lies behind it go by together (`scrolled`). A box that
    // scrolls with the glass inside it is another matter: the glass has moved in the window and
    // the page around that box has not, so the picture is taken again (one with room to spare,
    // read from where the glass now is, would show the page sliding the wrong way). A box that
    // scrolls under the glass changes what the glass shows, so the picture follows it (`under`)
    // until the scroll rests. One that scrolls elsewhere on the page is nothing to the glass.
    // An opt-in panel can move as one surface with its contents. Keep its cached
    // reflection during page scroll, but still follow scrolls inside the panel.
    let scrollTimer = 0
    const onScroll = (e: Event) => {
      const box = e.target instanceof Element ? e.target : null
      if (tracksViewport && box) {
        if (box.closest('[data-glass-skip]')) return
        page.stale = true
      }
      if (!box && scrollPanel) {
        clearTimeout(scrollTimer)
        if (view.visible) scrollTimer = window.setTimeout(refreshBackdrop, 100)
        return
      }
      if (!box) page.scrolled = true
      else if (box.contains(host)) page.stale = true
      else {
        const a = box.getBoundingClientRect()
        const b = canvas.getBoundingClientRect()
        if (!(a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom)) return
        page.under = performance.now()
        clearTimeout(page.followTimer)
        page.followTimer = window.setTimeout(() => {
          page.followTimer = 0
          page.under = 0
          page.stale = true
          view.repaint = true
          engine.wake()
        }, 48)
      }
      view.repaint = true
      engine.wake()
    }
    if (clear) {
      addEventListener('scroll', onScroll, { passive: true, capture: true })
      host.addEventListener('glass-refresh', refreshBackdrop)
    }
    engine.add(view)

    onCleanup(() => {
      cancelSnapshots(invalidatePage, dirty, refreshWhenStill)
      clearTimeout(letGo)
      clearTimeout(readLater)
      engine.remove(view)
      clearTimeout(scrollTimer)
      clearTimeout(page.timer)
      clearTimeout(page.followTimer)
      io.disconnect()
      ro.disconnect()
      trackedLayers.delete(host)
      host.removeEventListener('glass-measure', measure)
      mo.disconnect()
      removeEventListener('scroll', onScroll, { capture: true })
      host.removeEventListener('glass-refresh', refreshBackdrop)
      target.removeEventListener('pointerdown', onDown)
      target.removeEventListener('pointerup', onUp)
      target.removeEventListener('pointercancel', onUp)
      target.removeEventListener('pointerenter', onEnter)
      target.removeEventListener('pointerleave', onLeave)
      // A leaving view can display its last frame after releasing the engine and listeners.
      if (!host.closest('[data-glass-leaving]')) {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        delete host.dataset.glassReady
        delete host.dataset.glassTone
        host.style.removeProperty('--glass-bend')
        for (const b of buds) for (const name of ['--glass-drop-x', '--glass-drop-size', '--glass-drop-out']) b.el.style.removeProperty(name)
        canvas.style.scale = ''
      }
      poke = null
      pulseLayer = null
      nodLayer = null
      unlit()
    })
}, { flush: 'post' })
</script>

<template>
  <canvas ref="canvasRef" width="0" height="0" aria-hidden="true"
    style="position: absolute; z-index: -1; max-width: none; pointer-events: none; width: 0; height: 0" />
</template>
