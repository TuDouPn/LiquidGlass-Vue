// Logical coordinates shared by the SVG track and the liquid canvas.
export const arc = { center: 120, radius: 103, height: 138 } as const

// Draw one continuous stream. The two edges and the reflections between them
// share a flow field, so the light follows the moving surface.
export function paintProgress(
  ctx: CanvasRenderingContext2D, width: number, height: number,
  fraction: number, strength: number, phase: number,
  material: { color: string; tint: number; bend: number; glass?: HTMLCanvasElement; rtl: boolean; curved: boolean },
) {
  const { color, tint, glass, rtl, curved } = material
  const { center, radius: track } = arc
  const areaHeight = curved ? arc.height : height * 2
  const inset = Math.min(2, height * .1)
  const length = (curved ? Math.PI * track : width - 2 * inset) * fraction
  const radius = Math.min(height / 2 - inset, length / 2)
  ctx.clearRect(0, 0, width, areaHeight)
  if (length <= 0) return

  const left = curved ? 0 : inset + radius
  const right = curved ? length : inset + length - radius
  const span = right - left
  const motion = Math.min(2, Math.max(0, strength)) * Math.min(1, span / height)
  const count = Math.max(1, Math.ceil(span / 2))
  const surface = new Path2D()
  const base: number[] = []
  const highlight: number[] = []
  const reflection: number[] = []
  const bend: number[] = []
  const bands = curved ? ctx.createConicGradient(Math.PI, center, center) : ctx.createLinearGradient(left, 0, right, 0)
  const period = Math.max(100, height * 5.6)
  let top = 0
  let bottom = 0

  // Express the same surface in distance along the track and depth across it.
  function point(path: Path2D, x: number, y: number) {
    if (!curved) return path.lineTo(x, y)
    const r = track + height - y
    path.lineTo(center - r * Math.cos(x / track), center - r * Math.sin(x / track))
  }

  // Waves enter at the left; a smaller, reflected wave travels back from
  // the moving front. Unequal wavelengths keep the crests from marching in step.
  for (let i = 0; i <= count; i++) {
    const x = left + span * i / count
    const u = (x - left) / period * 2 * Math.PI
    const wake = Math.exp((x - right) / period)
    // Fade each ridge continuously into both rounded ends.
    const edge = Math.min(1, (x - left) / height, (right - x) / height)
    const taper = edge * edge * (3 - 2 * edge)
    const a = Math.sin(u - phase)
    const ripple = 1.62 * u - 1.19 * phase + .9 * a
    const b = Math.sin(ripple)
    const c = Math.sin(.72 * u + phase * .78) * wake
    const gain = radius * motion * taper
    // Horizontal displacement peaks on the slopes between crests and troughs.
    if (motion && glass && !curved) bend.push(material.bend * gain * (.42 * Math.cos(u - phase) + .11 * Math.cos(ripple)))
    top = height - radius + gain * (.13 + .23 * a + .115 * b + .1 * c)
    bottom = height + radius + gain * (.05 * b - .04 * a - .025 * c)
    point(surface, x, top)
    base.push(bottom)
    highlight.push(top + (bottom - top) * taper * (.16 + motion * (.045 * b - .034 * a)))
    reflection.push(bottom - (bottom - top) * taper * (.18 + motion * (.06 * a + .025 * c)))
    if (motion && (i % 3 === 0 || i === count)) {
      const light = .5 + .28 * b - .22 * a
      bands.addColorStop(i / count * (curved ? fraction / 2 : 1), `rgba(145,250,255,${motion * .35 * taper * light ** 3})`)
    }
  }

  // Ease the flowing profile around the nose without changing its endpoint.
  const shape = new Path2D(surface)
  const end = right + radius
  const angle = Math.PI * fraction
  const tipX = center - track * Math.cos(angle)
  const tipY = center - track * Math.sin(angle)
  if (curved) {
    shape.arc(tipX, tipY, radius, angle + Math.PI, angle + 2 * Math.PI)
  } else {
    shape.bezierCurveTo(right + .7 * radius, top, end, height - radius * .42, end, height)
    shape.bezierCurveTo(end, height + radius * .48, right + .48 * radius, bottom, right, bottom)
  }
  function returnAlong(path: Path2D, samples: number[]) {
    for (let i = count; i >= 0; i--) point(path, left + span * i / count, samples[i])
  }
  returnAlong(shape, base)
  if (curved) shape.arc(center - track, center, radius, 0, Math.PI)
  else shape.arc(left, height, radius, Math.PI / 2, 1.5 * Math.PI)
  shape.closePath()
  ctx.save()
  ctx.clip(shape)
  if (motion && glass) {
    if (curved) refractArc(ctx, glass, rtl, motion, material.bend * radius * .38 * Math.sin(phase))
    else refractWave(ctx, glass, rtl, width, height, left, span, bend, motion)
  }
  ctx.globalAlpha = tint
  ctx.fillStyle = color
  ctx.fillRect(0, 0, width, areaHeight)
  ctx.globalAlpha = 1
  if (motion) {
    ctx.fillStyle = bands
    ctx.fillRect(0, 0, width, areaHeight)
  }

  const light = curved ? ctx.createRadialGradient(center, center, track + radius, center, center, track - radius)
    : ctx.createLinearGradient(0, height - radius, 0, height + radius)
  light.addColorStop(0, '#ffffffcc')
  light.addColorStop(.13, '#ffffff4d')
  light.addColorStop(.26, '#ffffff00')
  light.addColorStop(.68, '#00174d20')
  light.addColorStop(.78, '#00174d45')
  light.addColorStop(.92, '#8ffbff85')
  light.addColorStop(1, '#dcffffbf')
  ctx.fillStyle = light
  ctx.fillRect(0, 0, width, areaHeight)
  if (motion) {
    // Soft, tapered caustics on opposite faces of the same stream.
    const glint = new Path2D(surface)
    returnAlong(glint, highlight)
    ctx.fillStyle = `rgba(255,255,255,${motion * .16})`
    ctx.fill(glint)
    const bounce = new Path2D()
    for (let i = 0; i <= count; i++) point(bounce, left + span * i / count, base[i])
    returnAlong(bounce, reflection)
    ctx.fillStyle = `rgba(154,250,255,${motion * .15})`
    ctx.fill(bounce)
  }
  ctx.save()
  if (curved) {
    ctx.translate(tipX, tipY)
    ctx.rotate(angle - Math.PI / 2)
  } else ctx.translate(right, height)
  const nose = ctx.createLinearGradient(-.5 * radius, 0, radius, 0)
  nose.addColorStop(0, '#ffffff00')
  nose.addColorStop(.48, '#ffffff12')
  nose.addColorStop(.84, '#ffffff88')
  nose.addColorStop(1, '#ffffffdf')
  ctx.fillStyle = nose
  ctx.fillRect(-.5 * radius, -height, 1.5 * radius, height * 2)
  ctx.restore()
  ctx.strokeStyle = '#ffffff98'
  ctx.lineWidth = 1.4
  ctx.stroke(shape)
  ctx.restore()
}

// Rotate the square lens about the centre of the arc. Its canvas includes
// symmetric padding for the rim, so scale it by the unpadded diameter.
function refractArc(
  ctx: CanvasRenderingContext2D, glass: HTMLCanvasElement, rtl: boolean, motion: number, shift: number,
) {
  const { center } = arc
  const w = parseFloat(glass.style.width)
  const h = parseFloat(glass.style.height)
  const scale = 2 * center / (w + 2 * parseFloat(glass.style.left))
  if (!Number.isFinite(scale) || scale <= 0 || !w || !h) return
  ctx.save()
  ctx.globalAlpha = Math.min(1, motion * 1.5)
  ctx.translate(center, center)
  ctx.rotate(shift * motion / arc.radius)
  ctx.scale(rtl ? -scale : scale, scale)
  ctx.drawImage(glass, -w / 2, -h / 2, w, h)
  ctx.restore()
}

// Reuse the track's refracted image only while the wave is moving.
// The track itself stays visible through the tint when the liquid settles.
function refractWave(
  ctx: CanvasRenderingContext2D, glass: HTMLCanvasElement, rtl: boolean,
  width: number, height: number, left: number, span: number, bend: number[], motion: number,
) {
  // The glass canvas includes padding for its rim and has its own pixel ratio.
  const style = glass.style
  const sx = glass.width / parseFloat(style.width)
  const sy = glass.height / parseFloat(style.height)
  const ox = -parseFloat(style.left)
  const oy = -parseFloat(style.top)
  if (!Number.isFinite(sx + sy + ox + oy) || sx <= 0 || sy <= 0) return

  ctx.save()
  ctx.globalAlpha = Math.min(1, motion * 1.5)
  if (rtl) {
    ctx.translate(width, 0)
    ctx.scale(-1, 1)
  }
  // Share source edges and snap destination edges to device pixels. Keep
  // the source monotonic even on steep waves at maximum intensity.
  const dpr = ctx.canvas.width / width
  let x = Math.round(left * dpr) / dpr
  let source = x
  for (let i = 1; i < bend.length; i++) {
    const next = Math.round((left + span * i / (bend.length - 1)) * dpr) / dpr
    if (next <= x) continue
    const sample = Math.max(source + (next - x) * .1, next + bend[i])
    const dx = rtl ? width - next : x
    const src = rtl ? width - sample : source
    ctx.drawImage(glass, (ox + src) * sx, oy * sy, (sample - source) * sx, height * sy,
      dx, height / 2, next - x, height)
    x = next
    source = sample
  }
  ctx.restore()
}
