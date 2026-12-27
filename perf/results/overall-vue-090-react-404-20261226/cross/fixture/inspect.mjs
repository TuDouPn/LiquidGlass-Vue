// This probe is used only outside the timed series.
export function inspect() {
  const proto = WebGL2RenderingContext.prototype
  const query = proto.getProgramParameter
  const slow = window.slowQueries = []
  proto.getProgramParameter = function(program, parameter) {
    const t = performance.now()
    const result = query.call(this, program, parameter)
    const duration = performance.now() - t
    if (duration > 25) {
      slow.push({t, duration, parameter: parameter === this.LINK_STATUS ? 'LINK_STATUS' : parameter})
    }
    return result
  }
  const draw = CanvasRenderingContext2D.prototype.drawImage
  window.popupCopies = 0
  CanvasRenderingContext2D.prototype.drawImage = function(source,...args) {
    if (this.canvas.closest?.('[data-glass-popup]') && source instanceof HTMLCanvasElement) ++window.popupCopies
    return draw.call(this,source,...args)
  }
}
export function inspectPanel() {
  const option = document.querySelectorAll('[role=option]')[1]
  const el = option.closest('[data-glass-popup]')
  const box = el.getBoundingClientRect()
  const canvas = el.querySelector('canvas')
  let opaque = 0
  if (canvas.width && canvas.height) {
    const ctx = new OffscreenCanvas(canvas.width,canvas.height).getContext('2d',{willReadFrequently:true})
    ctx.drawImage(canvas,0,0)
    const px = ctx.getImageData(0,0,canvas.width,canvas.height).data
    for(let i=3;i<px.length;i+=4) if(px[i])++opaque
  }
  return {
    checkedAt: performance.now(),
    visible: option.checkVisibility({opacityProperty:true,visibilityProperty:true}),
    fallback: el.hasAttribute('data-glass-off'),
    box: [box.width,box.height], canvas:[canvas.width,canvas.height],
    copies:window.popupCopies, opaque, slow:window.slowQueries
  }
}

