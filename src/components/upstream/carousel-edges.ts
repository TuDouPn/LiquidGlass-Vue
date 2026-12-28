// Liquid Glass UI, MIT. Edge optics adapted from glass-carousel.tsx at 2107a38.
// Copyright (c) 2026 Bilal Abdullah Gürşen. See LICENSE.upstream.
// The exponential push and swell follow HorizonX's Glass Edge Slider.
import { cancelSnapshots, drawDom, snapshotStrips } from './dom-snapshot'
import { getGlassEngine } from './engine'
import { linkTransition } from './glass-gpu'
import { emptyCanvas } from './offscreen'

export interface GlassCarouselBend {
  push?: number
  reach?: number
  swell?: number
  swellReach?: number
  bow?: number
  depth?: number
  split?: number
}

export interface GlassCarouselFade {
  edge?: number | string
  blur?: number
}

const limit = 16
const gutter = 8
const pixels = 4 * 1024 * 1024
const defaults = { push: 2, reach: 2, swell: 0.095, swellReach: 0.89, bow: 0.31, depth: 3.15, split: 1.255 }

function tune(options: GlassCarouselBend) {
  const result = { ...defaults }
  for (const key of Object.keys(defaults) as (keyof GlassCarouselBend)[]) {
    const value = options[key]
    if (value != null && Number.isFinite(value)) result[key] = Math.max(0, Math.min(key === 'swell' ? 0.5 : 4, value))
  }
  return result
}

// A single drawing buffer holds just the two edge strips, never the centre.
const vertex = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

const fragment = `#version 300 es
precision highp float;
uniform sampler2D pictures;
uniform vec4 boxes[${limit}];
uniform float opacity[${limit}];
uniform int count, columns;
uniform vec2 cell, pixelSize, windowSize;
uniform bool vertical;
uniform float depth, endAt, push, reach, swell, swellReach, bow, split, fade;
out vec4 color;
vec2 turn(vec2 p) { return vertical ? p.yx : p; }
float fall(float d, float lengthPx) {
  float e = exp(-depth / lengthPx);
  return max(0., (exp(-d / lengthPx) - e) / max(1. - e, 0.00001));
}
vec4 slide(vec2 point, vec2 dx, vec2 dy) {
  vec2 atlas = vec2(textureSize(pictures, 0));
  for (int i=0; i<${limit}; i++) {
    if (i >= count) break;
    vec4 b = boxes[i];
    vec2 uv = (point - b.xy) / b.zw;
    if (all(lessThan(abs(uv - 0.5), vec2(0.5)))) {
      vec2 start = vec2(i % columns, i / columns) * (cell + ${2*gutter}.) + ${gutter}.;
      vec2 scale = cell / (atlas * b.zw);
      return textureGrad(pictures, (start + uv * cell) / atlas, dx * scale, dy * scale) * opacity[i];
    }
  }
  return vec4(0.);
}
void main() {
  vec2 p = turn(gl_FragCoord.xy * pixelSize);
  // WebGL's origin is at the bottom. In the vertical case the top strip
  // occupies the top half of the packed buffer.
  if (vertical) p.x = 2. * endAt - p.x;
  else p.y = windowSize.y - p.y;
  bool second = p.x >= endAt;
  float d = second ? 2. * endAt - p.x : p.x;
  float mid = windowSize.y * 0.5;
  float y = (p.y - mid) / (mid * 1.3);
  float shift = push * (1. + bow * (1. - y*y)) * fall(d, reach);
  float x = second ? windowSize.x - d : d;
  float spread = 1. + swell * fall(d, swellReach);
  vec2 s = turn(vec2(x + (second ? -shift : shift), mid + (p.y - mid) / spread));
  vec2 dx = dFdx(s), dy = dFdy(s);
  vec4 c = slide(s, dx, dy);
  if (split > 0. && shift > 0. && c.a > 0.) {
    vec2 offset = turn(vec2((second ? -shift : shift) * split, 0.));
    vec4 r = slide(s + offset, dx, dy), b = slide(s - offset, dx, dy);
    if (r.a > 0.) c.r = r.r * c.a / r.a;
    if (b.a > 0.) c.b = b.b * c.a / b.a;
  }
  // Compensate for source-over compositing against the masked DOM below.
  float mask = clamp((d - depth) / (endAt - depth), 0., 1.);
  float coverage = fade > 0. ? min(1., d / fade) : 1.;
  color = c * (max(0., coverage - mask) / max(1. - c.a * mask, 0.0001));
}`

// GlassEngine schedules these draws but does not expose its WebGL state.
// Isolate the custom shader and share it across all visible carousels.
function createRenderer() {
  const canvas = emptyCanvas()
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false })
  if (!gl) return
  const build = () => {
    const program = gl.createProgram()
    if (!program) return
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)
      if (!shader) { gl.deleteProgram(program); return }
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
    }
    const link = linkTransition(gl, program)
    const locations = new Map<string, WebGLUniformLocation | null>()
    const at = (name: string) => {
      if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name))
      return locations.get(name)!
    }
    return { program, link, at }
  }
  let shader = build()
  const clients = new Set<(lost: boolean) => void>()
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault()
    shader = undefined
    for (const notify of clients) notify(true)
  })
  canvas.addEventListener('webglcontextrestored', () => {
    shader = build()
    for (const notify of clients) notify(false)
  })
  return {
    gl, canvas, clients,
    configured: null as WebGLTexture | null,
    get shader() { return shader },
    dispose() {
      shader?.link.cancel()
      if (shader) gl.deleteProgram(shader.program)
      canvas.width = canvas.height = 0
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
let shared: ReturnType<typeof createRenderer>

function snapshot(items: HTMLElement[], invalidate: () => void) {
  const first = items[0].getBoundingClientRect()
  const sheet = emptyCanvas()
  const ctx = sheet.getContext('2d')
  if (!ctx || !first.width || !first.height) return
  const ratio = Math.min(2, window.devicePixelRatio || 1)
  const width = Math.ceil(first.width * ratio), height = Math.ceil(first.height * ratio)
  const w = width + 2 * gutter, h = height + 2 * gutter
  const columns = Math.min(items.length, Math.floor(4096 / w))
  if (!columns) return
  const rows = Math.ceil(items.length / columns)
  if (rows * h > 4096 || columns * w * rows * h > pixels) return
  sheet.width = columns * w
  sheet.height = rows * h
  const track = items[0].parentElement!
  // The real scale and alpha come from the scroll timeline on every draw.
  // Normalize all faces together, then restore them before the next paint.
  track.setAttribute('data-glass-capture', '')
  try {
    items.forEach((item, index) => {
      const origin = item.getBoundingClientRect()
      ctx.save()
      ctx.setTransform(width / origin.width, 0, 0, height / origin.height,
        (index % columns) * w + gutter, Math.floor(index / columns) * h + gutter)
      ctx.beginPath()
      ctx.rect(0, 0, origin.width, origin.height)
      ctx.clip()
      drawDom(ctx, item, { origin, onStale: invalidate })
      ctx.restore()
    })
  } finally {
    track.removeAttribute('data-glass-capture')
  }
  return { sheet, width, height, columns }
}

export function bindCarouselEdges(host: HTMLElement, ends: [HTMLCanvasElement, HTMLCanvasElement], vertical: boolean, options: GlassCarouselBend) {
  const viewport = host.querySelector<HTMLElement>('.glass-carousel-viewport')!
  const track = viewport.querySelector<HTMLElement>('.glass-carousel-track')!
  const ruler = host.querySelector<HTMLElement>('.glass-carousel-measure')!
  const contexts = ends.map(el => el.getContext('2d'))
  let settings = tune(options)
  const boxes = new Float32Array(limit * 4)
  const opacity = new Float32Array(limit)
  let renderer: ReturnType<typeof createRenderer>
  let texture: WebGLTexture | null = null
  let picture: ReturnType<typeof snapshot>
  let packed: CanvasRenderingContext2D | null = null
  let stale = true, visible = false, stopped = false
  let cancel: (() => void) | undefined
  let sleepTimer = 0, watchUntil = 0
  let items: HTMLElement[] = []
  let observedItem: HTMLElement | undefined
  let priorSize = '', priorEnd = 0
  let fadeWidth = 0
  let redraw = true

  function show(on: boolean) {
    if (!on) {
      redraw = true
      releaseStrips()
    }
    host.toggleAttribute('data-glass-bent', on)
    host.toggleAttribute('data-edge-fade', on && fadeWidth > 0)
  }
  function releaseStrips() {
    if (!packed) return
    for (const end of ends) snapshotStrips.delete(end)
    packed.canvas.width = packed.canvas.height = 0
    packed = null
  }
  function contextChanged(lost: boolean) {
    texture = null
    if (lost) show(false)
    else invalidate()
  }
  function release() {
    show(false)
    cancel?.()
    cancel = undefined
    cancelSnapshots(invalidate)
    if (renderer) {
      renderer.clients.delete(contextChanged)
      if (texture) {
        if (renderer.configured === texture) renderer.configured = null
        renderer.gl.deleteTexture(texture)
      }
      if (!renderer.clients.size) { renderer.dispose(); shared = undefined }
      renderer = undefined
    }
    picture = undefined
    texture = null
    stale = true
    for (const end of ends) end.width = end.height = 0
  }
  function draw() {
    if (stopped || !visible || !host.isConnected) return false
    if (stale) {
      items = Array.from(track.children).filter((el): el is HTMLElement => el instanceof HTMLElement && el.classList.contains('glass-carousel-item'))
      // A new slideSize may not change the dimensions of its viewport.
      if (observedItem !== items[0]) {
        if (observedItem) geometry.unobserve(observedItem)
        observedItem = items[0]
        if (observedItem) geometry.observe(observedItem)
      }
      // A still picture would freeze a playing video, an embedded app or
      // another canvas. Keep the live SVG displacement in those cases.
      if (items.length < 2 || items.length > limit || track.querySelector('canvas,video,iframe') ||
        Array.from(track.querySelectorAll('img')).some(img => !img.complete || !img.naturalWidth ||
          (!img.crossOrigin && /^https?:/.test(img.currentSrc) && new URL(img.currentSrc).origin !== location.origin))) {
        show(false)
        return false
      }
    }
    const box = viewport.getBoundingClientRect()
    const slide = items[0].getBoundingClientRect()
    const [along, across, length] = vertical ? [box.height, box.width, slide.height] : [box.width, box.height, slide.width]
    const full = settings.reach * settings.depth * length
    const endAt = Math.floor(Math.min(full, (along - length) / 2))
    if (endAt < 8 || !across || !length || contexts.some(ctx => !ctx)) { show(false); return false }
    if (!renderer) {
      renderer = shared ??= createRenderer()
      renderer?.clients.add(contextChanged)
    }
    if (!renderer?.shader) { show(false); return false }
    const { gl, canvas, shader: { program, at, link } } = renderer
    const linked = link.poll()
    if (linked === null) return true
    if (!linked) { show(false); return false }
    const ratio = Math.min(2, window.devicePixelRatio || 1)
    const deep = Math.ceil(endAt * ratio), wide = Math.ceil(across * ratio)
    const [w, h] = vertical ? [wide, deep] : [deep, wide]
    // If the fade fits in the strips, fold it into their alpha. The glass
    // arrows then sample one DOM mask instead of compositing nested masks.
    const edge = vertical ? ruler.getBoundingClientRect().height : ruler.getBoundingClientRect().width
    const fade = edge <= endAt ? edge : 0
    if (fade !== fadeWidth) {
      fadeWidth = fade
      redraw = true
    }
    const dimensions = [along, across, length, ratio].join('/')
    const resize = priorSize !== dimensions
    if (stale || resize || !picture || !texture) {
      stale = true
      picture = snapshot(items, invalidate)
      if (!picture) { show(false); return false }
      texture ??= gl.createTexture()
      if (!texture) { show(false); return false }
      renderer.configured = null
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture.sheet)
      gl.generateMipmap(gl.TEXTURE_2D)
      picture.sheet.width = picture.sheet.height = 0
      if (gl.getError() !== gl.NO_ERROR) { show(false); return false }
      stale = false
      redraw = true
    }
    const depth = endAt * 0.6
    if (resize || priorEnd !== endAt) {
      priorSize = dimensions
      priorEnd = endAt
      host.style.setProperty('--bend-end', endAt + 'px')
      host.style.setProperty('--bend-depth', depth + 'px')
    }
    const configure = redraw
    items.forEach((item, i) => {
      const face = item.firstElementChild!
      const rect = face.getBoundingClientRect()
      const x = Math.fround(rect.left - box.left), y = Math.fround(rect.top - box.top)
      const alpha = Math.fround(Number(getComputedStyle(face).opacity))
      const j = i * 4
      if (boxes[j] !== x || boxes[j + 1] !== y || boxes[j + 2] !== Math.fround(rect.width) || boxes[j + 3] !== Math.fround(rect.height) || opacity[i] !== alpha) {
        boxes[j] = x
        boxes[j + 1] = y
        boxes[j + 2] = rect.width
        boxes[j + 3] = rect.height
        opacity[i] = alpha
        redraw = true
      }
    })
    if (!redraw) return performance.now() < watchUntil
    const bufferWidth = vertical ? w : w * 2
    const bufferHeight = vertical ? h * 2 : h
    if (canvas.width !== bufferWidth) canvas.width = bufferWidth
    if (canvas.height !== bufferHeight) canvas.height = bufferHeight
    if (gl.drawingBufferWidth !== bufferWidth || gl.drawingBufferHeight !== bufferHeight) {
      show(false)
      return false
    }
    // A scrolling carousel changes only the transformed boxes and opacity.
    // Restore constants after another carousel used the shared context.
    if (renderer.configured !== texture || configure) {
      gl.useProgram(program)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(at('windowSize'), along, across)
      gl.uniform2f(at('pixelSize'), vertical ? across / w : endAt / w, vertical ? endAt / h : across / h)
      gl.uniform2f(at('cell'), picture.width, picture.height)
      gl.uniform1i(at('columns'), picture.columns)
      gl.uniform1i(at('vertical'), Number(vertical))
      gl.uniform1i(at('count'), items.length)
      const scale = depth / (settings.reach * settings.depth)
      gl.uniform1f(at('depth'), depth)
      gl.uniform1f(at('endAt'), endAt)
      gl.uniform1f(at('fade'), fadeWidth)
      gl.uniform1f(at('reach'), Math.max(0.01, settings.reach * scale))
      gl.uniform1f(at('swellReach'), Math.max(0.01, settings.swellReach * scale))
      gl.uniform1f(at('push'), settings.push * scale)
      gl.uniform1f(at('swell'), settings.swell)
      gl.uniform1f(at('bow'), settings.bow)
      gl.uniform1f(at('split'), settings.split)
      renderer.configured = texture
    }
    gl.uniform4fv(at('boxes[0]'), boxes)
    gl.uniform1fv(at('opacity[0]'), opacity)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (gl.isContextLost()) { show(false); return false }
    // Horizontal arrows repeatedly sample the edge under them. Keep the
    // packed WebGL result in one private 2D buffer (at most 1 MiB RGBA).
    // Splitting this copy avoids reading back the visible canvases.
    if (!vertical && bufferWidth * bufferHeight <= 262144) {
      packed ??= emptyCanvas().getContext('2d')
      if (packed) {
        if (packed.canvas.width !== bufferWidth) packed.canvas.width = bufferWidth
        if (packed.canvas.height !== bufferHeight) packed.canvas.height = bufferHeight
        packed.globalCompositeOperation = 'copy'
        packed.drawImage(canvas, 0, 0)
      }
    } else releaseStrips()
    ends.forEach((end, i) => {
      if (end.width !== w) end.width = w
      if (end.height !== h) end.height = h
      const ctx = contexts[i]!
      ctx.globalCompositeOperation = 'copy'
      const x = vertical ? 0 : i * w, y = vertical ? i * h : 0
      if (packed && snapshotStrips.get(end)?.x !== x) snapshotStrips.set(end, { source: packed.canvas, x, y })
      ctx.drawImage(packed?.canvas ?? canvas, x, y, w, h, 0, 0, w, h)
    })
    redraw = false
    show(true)
    return performance.now() < watchUntil
  }
  function paint() {
    try {
      return draw()
    } catch {
      // Unavailable GPU resources or an unreadable snapshot must never
      // interrupt the shared animation loop or hide the original content.
      show(false)
      return false
    }
  }
  function schedule() {
    if (!visible || stopped || cancel) return
    cancel = getGlassEngine()?.drive(() => {
      const more = paint()
      if (!more) cancel = undefined
      return more
    })
  }
  function invalidate() { stale = true; schedule() }
  function visibility(on: boolean) {
    visible = on
    clearTimeout(sleepTimer)
    if (on) invalidate()
    else if (renderer) sleepTimer = window.setTimeout(release, 2000)
  }
  const observer = typeof IntersectionObserver !== 'undefined' ?
    new IntersectionObserver(entries => visibility(entries[entries.length - 1].isIntersecting)) : null
  observer?.observe(host)
  if (!observer) visibility(true)
  const resize = new ResizeObserver(invalidate)
  resize.observe(viewport)
  const geometry = new ResizeObserver(schedule)
  geometry.observe(ruler)
  const root = host.closest('.glass-carousel')!
  const content = new MutationObserver(records => {
    // Scroll, looping and overscroll move whole slides without changing
    // the pixels stored for each one.
    if (records.some(r => r.type !== 'attributes' ||
      (r.target !== root && r.target !== track && (r.target as Element).parentElement !== track))) stale = true
    // The SDK writes --carousel-progress and the overscroll translation
    // inside its spring's animation frame. Waiting for the next scroll event
    // would show the previous slide position across the handoff to the DOM.
    if (!stale && records.some(r => r.target === root || r.target === track)) {
      if (paint()) schedule()
    } else schedule()
  })
  content.observe(root, { attributes: true, attributeFilter: ['style'] })
  content.observe(track, {
    subtree: true, attributes: true, attributeFilter: ['style', 'class', 'src', 'srcset', 'data-active'],
    characterData: true, childList: true,
  })
  const theme = new MutationObserver(invalidate)
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme', 'lang', 'style'] })
  const transition = (e: TransitionEvent) => {
    if ((e.target as Element).classList.contains('glass-carousel-face')) {
      watchUntil = performance.now() + 400
      schedule()
    }
  }
  track.addEventListener('transitionrun', transition)
  track.addEventListener('load', invalidate, true)
  viewport.addEventListener('scroll', schedule, { passive: true })
  window.addEventListener('resize', invalidate)
  document.fonts?.addEventListener('loadingdone', invalidate)
  function dispose() {
    stopped = true
    clearTimeout(sleepTimer)
    observer?.disconnect()
    resize.disconnect()
    geometry.disconnect()
    content.disconnect()
    theme.disconnect()
    track.removeEventListener('transitionrun', transition)
    track.removeEventListener('load', invalidate, true)
    viewport.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', invalidate)
    document.fonts?.removeEventListener('loadingdone', invalidate)
    release()
    host.style.removeProperty('--bend-end')
    host.style.removeProperty('--bend-depth')
  }
  return {
    dispose,
    update(value: GlassCarouselBend) {
      settings = tune(value)
      redraw = true
      schedule()
    },
  }
}
