import { drawDom } from './dom-snapshot'
import type { GlassLens, GlassView } from './engine'

export type BackdropSource = {
  host: Element
  root: () => Element
  except?: string
  live: boolean
  invalidate: () => void
}
type Rect = { left: number; top: number; width: number; height: number }
type Entry = Rect & { view: GlassView; source: BackdropSource; scale: number }
type Image = { tex: WebGLTexture | null; w: number; h: number; users: Set<GlassView> }
type Sample = Rect & { image: Image; uv: [number, number, number, number] }

// Screen space, including the shadow margin above and to the left of the glass.
const rect = (m: GlassLens): Rect => ({
  left: m.screenX - m.cx, top: m.screenY - m.cy, width: m.width, height: m.height,
})

/** Capture neighbouring glass with a common DOM source once. Keep the texture
 * until its last user leaves. Never share between different panels or masks. */
export function sharedBackdrops(gl: WebGL2RenderingContext, upload: (image: Image, canvas: HTMLCanvasElement) => void, wake: () => void) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  const groups = new Map<Element, Map<string, Entry[]>>()
  const samples = new Map<GlassView, Sample>()
  const pending: (() => void)[] = []
  let flushing = false

  function release(view: GlassView) {
    const sample = samples.get(view)
    if (!sample) return
    samples.delete(view)
    sample.image.users.delete(view)
    if (!sample.image.users.size) gl.deleteTexture(sample.image.tex)
    view.backdrop?.invalidate()
  }

  function stage(view: GlassView, m: GlassLens, refresh: boolean, scale: number, draw: () => void) {
    const source = view.backdrop
    if (flushing || !ctx || !source || (!refresh && !source.live)) return false
    if (view.near?.length || view.held || Math.abs((m.scale ?? 1) - 1) > 0.02) {
      release(view)
      return false
    }
    const root = source.root()
    const key = JSON.stringify([source.except, scale])
    const buckets = groups.get(root) ?? new Map<string, Entry[]>()
    const list = buckets.get(key) ?? []
    list.push({ ...rect(m), source, view, scale })
    buckets.set(key, list)
    groups.set(root, buckets)
    pending.push(draw)
    return true
  }

  function capture(root: Element, entries: Entry[]) {
    const first = entries[0]
    const left = Math.floor(Math.min(...entries.map(e=>e.left)))
    const top = Math.floor(Math.min(...entries.map(e=>e.top)))
    const right = Math.ceil(Math.max(...entries.map(e=>e.left + e.width)))
    const bottom = Math.ceil(Math.max(...entries.map(e=>e.top + e.height)))
    const width = right - left, height = bottom - top
    const area = entries.reduce((sum,e)=>sum + e.width * e.height, 0)
    const w = Math.ceil(width * first.scale), h = Math.ceil(height * first.scale)
    const hosts = new Set(entries.map(e=>e.source.host))
    const bounds = entries.length > 1 ? entries.map(e => e.source.host.getBoundingClientRect()) : []
    // Bound memory and leave sparse or nested scenes to their own samplers.
    const compatible = ctx && entries.length > 1 && width * height <= area * 1.7 &&
      w > 0 && h > 0 && w * h <= 2048 * 1024 && Math.max(w,h) <= 4096 &&
      bounds.every((a, i) => bounds.every((b, j) => i === j || (
        !entries[i].source.host.contains(entries[j].source.host) &&
        (a.left >= b.right || a.top >= b.bottom || b.left >= a.right || b.top >= a.bottom)
      )))
    if (!compatible) {
      for (const e of entries) release(e.view)
      return
    }
    const previous = samples.get(first.view)?.image
    const image: Image = previous && previous.users.size === entries.length &&
      entries.every(e=>previous.users.has(e.view)) ? previous : { tex: null, w: 0, h: 0, users: new Set() }
    if (canvas.width !== w) canvas.width = w
    if (canvas.height !== h) canvas.height = h
    ctx.resetTransform()
    ctx.clearRect(0, 0, w, h)
    ctx.save()
    ctx.scale(w / width, h / height)
    const except = first.source.except
    drawDom(ctx, root, {
      origin: {left,top}, region: {left,top,right,bottom},
      skip: el => hosts.has(el) || el.hasAttribute('data-glass-skip') || (!!except && el.matches(except)),
      onStale: () => {
        for (const v of image.users) v.dirty = true
        if (image.users.size) wake()
      },
    })
    ctx.restore()
    upload(image, canvas)
    for (const e of entries) {
      if (!image.users.has(e.view)) release(e.view)
      image.users.add(e.view)
      samples.set(e.view, { ...e, image, uv: [
        (e.left - left) / width, (bottom - e.top - e.height) / height, e.width / width, e.height / height,
      ] })
    }
  }

  function flush() {
    if (!pending.length) return
    flushing = true
    try {
      for (const [root, buckets] of groups) {
        for (const entries of buckets.values()) capture(root, entries)
      }
      for (const draw of pending) draw()
    } finally {
      groups.clear()
      pending.length = 0
      flushing = false
    }
  }

  function read(view: GlassView, m: GlassLens) {
    const sample = samples.get(view)
    if (!sample) return
    const box = rect(m)
    if (Math.abs(box.left - sample.left) < 0.05 && Math.abs(box.top - sample.top) < 0.05 &&
        box.width === sample.width && box.height === sample.height && !view.near?.length) return sample
    release(view)
  }
  return {stage, read, release, flush}
}
