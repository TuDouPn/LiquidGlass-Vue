// Liquid Glass UI, MIT. Shared label painting from glass-lens.tsx.
const svgCache = new WeakMap<Element, Map<string, HTMLImageElement>>()
const dynamicIcons = new WeakSet<HTMLImageElement>()

// Compare the actual drawing inputs, including layout and interpolated CSS
// values. DOM mutation records alone miss hover, transitions and font changes.
type Inputs = (string | number | HTMLImageElement)[]
export type OptionPaint = { back: Inputs; front: Inputs }

export function changedLayers(previous: OptionPaint | undefined, next: OptionPaint): boolean | 'back' | 'front' {
  if (!previous) return true
  const same = (a: Inputs, b: Inputs) => a.length === b.length && a.every((value, i) => value === b[i])
  const back = !same(previous.back, next.back)
  const front = !same(previous.front, next.front)
  return back && front ? true : back ? 'back' : front ? 'front' : false
}

export function invalidateIcon(node: Node) {
  if (node instanceof SVGElement) svgCache.delete(node.ownerSVGElement ?? node)
}

function drawSvg(ctx: CanvasRenderingContext2D, el: SVGSVGElement, color: string, x: number, y: number, w: number, h: number, redraw: () => void, inputs?: Inputs) {
  let byColor = svgCache.get(el)
  if (!byColor) svgCache.set(el, (byColor = new Map()))
  let img = byColor.get(color)
  if (!img) {
    const clone = el.cloneNode(true) as SVGSVGElement
    clone.removeAttribute('class')
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    clone.setAttribute('width', String(w))
    clone.setAttribute('height', String(h))
    clone.style.color = color
    img = new Image()
    if (clone.querySelector('animate,animateMotion,animateTransform,set,style,[style*="animation"]')) dynamicIcons.add(img)
    // A cached image can outlive its lens when the glass material changes.
    const icon = img
    const detach = () => { icon.onload = icon.onerror = null }
    icon.onerror = detach
    icon.onload = () => {
      detach()
      redraw()
    }
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone))}`
    byColor.set(color, img)
  }
  if (img.complete && img.naturalWidth) {
    ctx.drawImage(img, x, y, w, h)
    inputs?.push('svg', dynamicIcons.has(img) ? NaN : img, x, y, w, h)
  }
}

const visible = (c: string) => !!c && c !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(c) && !/\/\s*0\)$/.test(c)

/**
 * Paints the container into `back` (everything beneath the lens) and the labels into `front` in
 * the selected colour. `through` is the colour a label has beneath the clear lens.
 */
export function paintOptions(
  back: CanvasRenderingContext2D,
  front: CanvasRenderingContext2D,
  root: HTMLElement,
  selectedColor: string,
  through: (own: string) => string,
  redraw: () => void,
  separateLabels = false,
  inputs?: OptionPaint,
) {
  const o = root.getBoundingClientRect()
  let lang: string | undefined
  try {
    lang = Intl.getCanonicalLocales(document.documentElement.lang)[0]
  } catch {
    // Not a language tag: the default locale's rules apply.
  }
  const walk = (el: Element) => {
    if (el instanceof HTMLCanvasElement || el.hasAttribute('data-glass-highlight') || el.hasAttribute('data-glass-lens-skip')) return
    const st = getComputedStyle(el)
    // A collapsed tab label still has a text range even when it is invisible.
    if (st.display === 'none' || st.visibility === 'hidden' || st.opacity === '0') return
    const r = el === root ? o : el.getBoundingClientRect()
    const x = r.left - o.left
    const y = r.top - o.top
    if (el instanceof SVGSVGElement) {
      if (r.width < 1 || r.height < 1) return
      if (!separateLabels) drawSvg(back, el, through(st.color), x, y, r.width, r.height, redraw, inputs?.back)
      drawSvg(front, el, selectedColor, x, y, r.width, r.height, redraw, inputs?.front)
      return
    }
    if (!separateLabels && st.display !== 'contents' && r.width > 1 && r.height > 1) {
      const radius = Math.min(parseFloat(st.borderTopLeftRadius) || 0, r.width / 2, r.height / 2)
      if (visible(st.backgroundColor)) {
        back.beginPath()
        back.roundRect(x, y, r.width, r.height, radius)
        back.fillStyle = st.backgroundColor
        back.fill()
        inputs?.back.push('fill', x, y, r.width, r.height, radius, st.backgroundColor)
      }
      const bw = parseFloat(st.borderTopWidth) || 0
      if (bw > 0 && st.borderTopStyle !== 'none' && visible(st.borderTopColor)) {
        back.beginPath()
        back.roundRect(x + bw / 2, y + bw / 2, r.width - bw, r.height - bw, Math.max(0, radius - bw / 2))
        back.lineWidth = bw
        back.strokeStyle = st.borderTopColor
        back.stroke()
        inputs?.back.push('stroke', x, y, r.width, r.height, radius, bw, st.borderTopColor)
      }
    }
    for (const n of el.childNodes) {
      if (n instanceof Element) walk(n)
      else if (n.nodeType === Node.TEXT_NODE && n.textContent?.trim()) {
        const range = document.createRange()
        range.selectNodeContents(n)
        const m = range.getBoundingClientRect()
        if (m.width < 1) continue
        // Labels are drawn as the page shows them (`uppercase` tabs).
        const raw = n.textContent.trim()
        const text = st.textTransform === 'uppercase' ? raw.toLocaleUpperCase(lang) : st.textTransform === 'lowercase' ? raw.toLocaleLowerCase(lang) : raw
        const font = `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`
        const spacing = st.letterSpacing === 'normal' ? '0px' : st.letterSpacing
        const opacity = Number(st.opacity)
        const layers = separateLabels ? [[front, selectedColor, inputs?.front]] as const
          : [[back, through(st.color), inputs?.back], [front, selectedColor, inputs?.front]] as const
        for (const [ctx, color, ops] of layers) {
          ctx.font = font
          ctx.letterSpacing = spacing
          ctx.textAlign = 'left'
          ctx.textBaseline = 'alphabetic'
          const mt = ctx.measureText(text)
          ctx.fillStyle = color
          const alpha = ctx.globalAlpha
          ctx.globalAlpha = alpha * opacity
          const left = m.left - o.left
          const baseline = m.top - o.top + (m.height - mt.fontBoundingBoxAscent - mt.fontBoundingBoxDescent) / 2 + mt.fontBoundingBoxAscent
          ops?.push('text', text, left, baseline, font, spacing, color, opacity, mt.width)
          ctx.fillText(text, left, baseline)
          ctx.globalAlpha = alpha
        }
      }
    }
  }
  walk(root)
}
