import { SPRINGS, stepSpring, type Spring } from './engine'

// Bake the same spring that moves the glass into time-based keyframes. The
// browser can advance the transform even when a texture update misses a vsync.
export function slideFrames(
  fromX: Spring, fromY: Spring, left: number, top: number,
  transform: (x: Spring, y: Spring, dt: number) => string,
) {
  const x = { ...fromX }, y = { ...fromY }
  const frames = [{ transform: transform(x, y, 0) }]
  const dt = 1 / 60
  for (let i = 1; i <= 60; i++) {
    const a = stepSpring(x, left, SPRINGS.slide, dt)
    const b = stepSpring(y, top, SPRINGS.slide, dt)
    frames.push({ transform: transform(x, y, dt) })
    if (!a && !b) break
  }
  return { frames, duration: (frames.length - 1) * dt * 1000 }
}
