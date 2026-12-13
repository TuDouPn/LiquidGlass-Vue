<script setup lang="ts">
// Liquid Glass UI, MIT. Original scrolling badge effect from glass-badge.tsx, 476bd84.
import { onMounted, shallowRef, watch } from 'vue'
import { watchActivity } from './upstream/frame'
import { drawAround, drawDom } from './upstream/dom-snapshot'
import { installGlassStyles } from './upstream/layer'
import { getGlassEngine, rgbCss, surfaceColorOf, type GlassView, type Rgb } from './upstream/engine'


const OPTION_UNITS = 80
const OPTICS = (OPTION_UNITS * 1.35) / 120
const HOVER_SPEED = 3.5
const HOVER_ACCEL = 1.6

const props = withDefaults(defineProps<{ text: string; dotColor?: string; speed?: number; tint?: number; motion?: 'once' | 'loop' | 'still' }>(), {
  speed: 0.4, tint: 0.82, motion: 'once',
})
const canvasRef = shallowRef<HTMLCanvasElement>()
onMounted(installGlassStyles)
watch(() => [canvasRef.value, props.dotColor, props.speed, props.tint] as const, ([canvas, dotColor, speed, tint], _, onCleanup) => {
    const host = canvas?.parentElement
    const ctx = canvas?.getContext('2d')
    const engine = getGlassEngine()
    if (!canvas || !host || !ctx || !engine) return

    let w = 0
    let h = 0
    let surface: Rgb = [1, 1, 1]
    let paint = 'blue'
    let ink = 'white'
    let dot = 'white'
    let font = '600 12px sans-serif'
    let offset = 0
    let lastTick = 0
    let active = true
    let finished = false
    let still = false
    let rate = 1
    let hovered = false
    // One tile covers one complete turn. Its alpha is composited over
    // the stationary backdrop in the same shader that bends the badge.
    let tile: { source: HTMLCanvasElement; width: number } | undefined
    let tileKey = ''
    const inkTile = (height: number, top: number) => {
      const text = props.text
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const key = JSON.stringify([text, font, ink, dot, h, height, dpr])
      if (key === tileKey) return tile
      tileKey = key
      // Replacing tiled ink does not change the stationary scene. Coming
      // back from the long-text fallback does: its ink was baked in.
      if (!tile) snap.stale = true
      tile = undefined
      const source = document.createElement('canvas')
      const brush = source.getContext('2d')
      if (!brush) return
      brush.font = font
      const width = brush.measureText(text).width + 12
      if (width * dpr > 4096) return
      source.width = Math.ceil(width * dpr)
      source.height = Math.round(height * dpr)
      brush.scale(source.width / width, source.height / height)
      brush.font = font
      brush.textAlign = 'left'
      brush.textBaseline = 'middle'
      brush.fillStyle = ink
      brush.fillText(text, 6, top + h / 2 + 0.5)
      brush.fillStyle = dot
      brush.fillRect(0, top + h / 2 - 1.5, 2, 4)
      brush.fillRect(width - 2, top + h / 2 - 1.5, 2, 4)
      return tile = { source, width }
    }
    const snap = { small: document.createElement('canvas'), stale: true }

    const measure = () => {
      w = host.offsetWidth
      h = host.offsetHeight
      const s = engine.resolveColor(surfaceColorOf(host.parentElement))
      surface = [s[0], s[1], s[2]]
      const had = 'glassReady' in host.dataset
      if (had) delete host.dataset.glassReady
      const st = getComputedStyle(host)
      const p = engine.resolveColor(st.backgroundColor)
      if (had) host.dataset.glassReady = ''
      paint = rgbCss([p[0], p[1], p[2]])
      ink = st.color
      dot = dotColor ?? st.color
      font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`
      snap.stale = true
    }

    const view: GlassView = {
      canvas,
      ctx,
      decorative: true,
      pauseOffscreen: true,
      dirty: true,
      visible: false,
      step: (dt, reduced) => {
        still = reduced || props.motion === 'still' || !speed
        if (!active || still || !view.visible || finished) return false
        rate += ((hovered ? HOVER_SPEED : 1) - rate) * Math.min(1, dt * HOVER_ACCEL)
        // A mobile engine may sleep between decorative frames. Preserve the
        // configured speed, without a large jump when interaction resumes.
        const now = performance.now()
        offset += (lastTick ? Math.min((now - lastTick) / 1000, 0.05) : dt) * speed * rate
        lastTick = now
        // Keep the last real WebGL frame. A long label makes one complete
        // pass, then sleeps until its text changes or motion is requested.
        if (props.motion === 'once' && Math.abs(offset) >= 1) {
          offset = 0
          finished = true
        }
        return true
      },
      lens: (refresh) => {
        if (refresh || !w) measure()
        if (w < 2 || h < 2) return null
        const padX = 6
        const padTop = 8
        const padBottom = Math.round(h * 0.9 + 6)
        const box = host.getBoundingClientRect()
        const strip = still ? undefined : inkTile(h + padTop + padBottom, padTop)
        return {
          left: -padX,
          top: -padTop,
          width: w + 2 * padX,
          height: h + padTop + padBottom,
          unit: h / OPTION_UNITS,
          cx: padX + w / 2,
          cy: padTop + h / 2,
          hx: w / 2,
          hy: h / 2,
          radius: 999,
          bodyX: 0,
          bevel: OPTION_UNITS * 0.42,
          shadow: 0.1,
          shadowSoftness: 30 * OPTICS,
          shadowOffset: 12 * OPTICS,
          strength: 1,
          color: surface,
          surface,
          edgeClear: 0,
          refraction: {
            marquee: strip && {
              source: strip.source,
              scale: (w + 2 * padX) / strip.width,
              offset: offset % 1 - padX / strip.width,
            },
            stableLayers: !!strip && !snap.stale,
            paint: (back) => {
              const children = props.text
              const dpr = back.getTransform().a
              back.translate(padX, padTop)
              // What sits behind the badge, painted at a quarter resolution: a cheap blur.
              const W = back.canvas.width
              const H = back.canvas.height
              if (snap.stale) {
                snap.stale = false
                const sw = Math.max(1, Math.round(W / 4))
                const sh = Math.max(1, Math.round(H / 4))
                snap.small.width = sw
                snap.small.height = sh
                const sc = snap.small.getContext('2d')
                if (sc) {
                  sc.setTransform(dpr / 4, 0, 0, dpr / 4, (padX * dpr) / 4, (padTop * dpr) / 4)
                  sc.fillStyle = rgbCss(surface)
                  sc.fillRect(-padX, -padTop, W, H)
                  const root = host.closest('[data-glass-plane]') ?? host.offsetParent ?? document.body
                  drawDom(sc, root, {
                    origin: { left: box.left, top: box.top },
                    region: { left: box.left - padX, top: box.top - padTop, right: box.right + padX, bottom: box.bottom + padBottom },
                    skip: (el) => el === host,
                    onStale: () => {
                      snap.stale = true
                      view.dirty = true
                      engine.wake()
                    },
                  })
                }
              }
              back.save()
              back.setTransform(1, 0, 0, 1, 0, 0)
              back.imageSmoothingQuality = 'high'
              back.drawImage(snap.small, 0, 0, W, H)
              back.restore()
              back.globalAlpha = tint
              back.fillStyle = paint
              back.fillRect(-padX, -padTop, w + 2 * padX, h + padTop + padBottom)
              back.globalAlpha = 1
              if (strip) return
              back.font = font
              back.textBaseline = 'middle'
              back.fillStyle = ink
              const mid = h / 2 + 0.5
              if (still) {
                snap.stale = true
                back.textAlign = 'center'
                back.fillText(children, w / 2, mid)
                return
              }
              const tw = back.measureText(children).width + 12
              back.textAlign = 'left'
              for (let x = -((offset % 1) * tw) - tw; x < w + tw; x += tw) {
                back.fillStyle = ink
                back.fillText(children, x + 6, mid)
                back.fillStyle = dot
                back.fillRect(x - 2, h / 2 - 1.5, 4, 4)
              }
            },
            refract: 22 * OPTICS,
            magnify: 0.1,
            dispersion: 0.12,
            blurCenter: 0,
            blurEdge: 2.2,
            frost: 0,
          },
          cursorLight: true,
          pointerLight: true,
          // What the rim of a clear badge mirrors: the page around it. A badge in its own
          // colour (`tint` above a clear button's 0.6) mirrors nothing.
          reflection:
            tint > 0.6
              ? undefined
              : {
                  height: h,
                  paint: (around, reach) => {
                    drawAround(around, host.closest('[data-glass-plane]') ?? document.body, { left: box.left - padX, top: box.top - padTop, width: w + 2 * padX, height: h + padTop + padBottom }, reach, {
                      skip: (el) => el === host || el.hasAttribute('data-glass-skip'),
                      onStale: dirty,
                    })
                  },
                },
          screenX: box.left + w / 2,
          screenY: box.top + h / 2,
        }
      },
      drawn: () => {
        host.dataset.glassReady = ''
      },
      lost: () => {
        delete host.dataset.glassReady
      },
    }

    const dirty = () => {
      snap.stale = true
      view.dirty = true
      engine.wake()
    }
    const io = new IntersectionObserver(([entry]) => {
      view.visible = entry.isIntersecting
      dirty()
    })
    io.observe(host)
    const ro = new ResizeObserver(dirty)
    ro.observe(host)
    const parent = host.offsetParent
    if (parent) ro.observe(parent)
    const restart = () => {
      finished = false
      lastTick = offset = 0
      view.repaint = true
      engine.wake()
    }
    const enter = (e: Event) => {
      if ((e as PointerEvent).pointerType !== 'mouse') return
      hovered = true
      if (finished) restart()
    }
    const leave = () => {
      hovered = false
    }
    parent?.addEventListener('pointerenter', enter)
    parent?.addEventListener('pointerleave', leave)
    engine.add(view)
    const fontsReady = () => { tileKey = ''; dirty() }
    document.fonts?.addEventListener('loadingdone', fontsReady)
    // The badge has fixed dimensions. A new label only changes the ink.
    const stopText = watch([() => props.text, () => props.motion], restart)
    const stopActivity = watchActivity(visible => {
      active = visible
      lastTick = 0
      if (active) dirty()
    })
    const plane = host.closest('[data-glass-plane]') ?? parent
    const observer = new MutationObserver(dirty)
    if (plane) observer.observe(plane, { attributes: true, attributeFilter: ['style', 'class', 'data-theme'] })
    plane?.addEventListener('load', dirty, true)
    onCleanup(() => {
      stopText()
      stopActivity()
      observer.disconnect()
      plane?.removeEventListener('load', dirty, true)
      document.fonts?.removeEventListener('loadingdone', fontsReady)
      engine.remove(view)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      io.disconnect()
      ro.disconnect()
      parent?.removeEventListener('pointerenter', enter)
      parent?.removeEventListener('pointerleave', leave)
      delete host.dataset.glassReady
    })
}, { flush: 'post' })
</script>

<template>
  <span data-glass-host="" class="pointer-events-none inline-flex h-[22px] w-16 items-center overflow-visible rounded-full bg-[#3291FF] text-xs leading-none font-semibold tracking-[-0.01em] [:where(&)]:text-white">
    <canvas ref="canvasRef" aria-hidden="true" style="position:absolute;max-width:none;pointer-events:none;width:0;height:0" />
    <span class="sr-only">{{ text }}</span>
    <span aria-hidden="true" data-glass-fallback
      class="flex w-full overflow-hidden rounded-full [mask-image:linear-gradient(to_right,transparent,#000_18%,#000_82%,transparent)] motion-reduce:hidden">
      <span data-glass-marquee :style="{ animationIterationCount: motion === 'loop' ? 'infinite' : '1', animationName: motion === 'still' ? 'none' : undefined }" class="flex w-max shrink-0 items-center">
        <span v-for="n in 4" :key="n" class="flex items-center">
          <span class="px-1">{{ text }}</span>
          <span class="size-1" :style="{ background: dotColor ?? 'currentColor' }" />
        </span>
      </span>
    </span>
    <span aria-hidden="true" data-glass-fallback class="hidden w-full text-center motion-reduce:block">{{ text }}</span>
  </span>
</template>
