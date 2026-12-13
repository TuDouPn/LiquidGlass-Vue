import { drawDom } from './dom-snapshot'
import { frameNumber } from './frame'

// The two arrows share one atlas. Only the positions and opacity of its
// slots change during a swipe. Dynamic or masked slots keep DOM sampling.
type Box = [number, number, number, number]
type Cell = { rect: Box; index: number; opacity: number }
export type SlideFrame = {
  source: HTMLCanvasElement
  version: number
  clip: Box
  cells: Cell[]
  count: number
}
type Sheet = ReturnType<typeof createSheet>
const sheets = new WeakMap<Element, Sheet>()
const MAX_PIXELS = 1024 * 1024
function createSheet(root: Element) {
  const source = document.createElement('canvas')
  const ctx = source.getContext('2d')
  const clients = new Set<() => void>()
  let version = 0, dirty = true
  let faces: HTMLElement[] = []
  let ready = false
  const invalidate = () => {
    if (dirty) return
    dirty = true
    for (const notify of clients) notify()
  }
  const observer = new MutationObserver(events => {
    // SDK cursor changes and scroll position do not change the artwork.
    if (events.some(e=>e.type !== 'attributes' || e.target === root || e.target === document.documentElement ||
        (e.target as Element).closest('.glass-carousel-face'))) invalidate()
  })
  observer.observe(root, {subtree:true,childList:true,characterData:true,attributes:true,
    attributeFilter:['class','style','src','srcset','d','fill','stroke','viewBox','data-glass-strip']})
  observer.observe(document.documentElement, {attributes:true,attributeFilter:['class','data-theme','style']})
  const resize = new ResizeObserver(invalidate)
  resize.observe(root)
  root.addEventListener('load',invalidate,true)
  document.fonts?.addEventListener('loadingdone',invalidate)

  function capture(width: number,height: number) {
    if (!ctx || !root.hasAttribute('data-glass-strip')) return false
    faces = Array.from(root.querySelectorAll<HTMLElement>('.glass-carousel-face'))
    if (faces.length < 2 || faces.length > 8 || width < 1 || height < 1 ||
        root.querySelector('video,canvas,iframe,input,textarea,[contenteditable],animate,animateTransform,[data-glass-host]')) return false
    if (faces.some(el=>Math.abs(el.offsetWidth-width)>2 ||
        el.getAnimations({subtree:true}).some(a=>a.effect instanceof KeyframeEffect && a.effect.target!==el))) return false
    const scale = Math.min(1.5,devicePixelRatio,Math.sqrt(MAX_PIXELS/(width*height*faces.length)),4096/(width*faces.length))
    if (scale<1 || height*scale>4096) return false
    const w = Math.floor(width*scale), h = Math.floor(height*scale)
    source.width = w*faces.length
    source.height = h
    for (const [i,el] of faces.entries()) {
      const b = el.getBoundingClientRect()
      if (!b.width || !b.height) return false
      ctx.save()
      ctx.translate(w*i,0)
      ctx.beginPath()
      ctx.rect(0,0,w,h)
      ctx.clip()
      ctx.scale(w/b.width,h/b.height)
      drawDom(ctx,el,{origin:b,opaqueRoot:true,onStale:invalidate,skip:e=>e.hasAttribute('data-glass-skip')})
      ctx.restore()
    }
    version++
    return true
  }

  let lastFrame = -1
  let viewport: DOMRect
  let positions: {rect: DOMRect; index: number; opacity: number}[] = []
  function read(x: number, y: number, w: number, h: number): SlideFrame | undefined {
    const frame = frameNumber()
    // A scroll changes placement, not the artwork. Read the viewport and
    // moving faces once for every control sharing this strip in this frame.
    if (dirty || frame < 0 || frame !== lastFrame) {
      lastFrame = frame
      if (dirty || ready) viewport = root.getBoundingClientRect()
      if (dirty) {
        dirty = false
        ready = capture(viewport.width, viewport.height)
      }
      positions = []
      if (ready) {
        for (const [index,el] of faces.entries()) {
          const rect = el.getBoundingClientRect()
          if (rect.left >= viewport.right || rect.right <= viewport.left || !rect.width || !rect.height) continue
          positions.push({ rect, index, opacity: Number(getComputedStyle(el).opacity) })
        }
      }
    }
    if (!ready) return
    const box = (r: DOMRect): Box => [(r.left-x)/w, (r.top-y)/h, r.width/w, r.height/h]
    const cells: Cell[] = []
    for (const {rect:r,index,opacity} of positions) {
      if (r.left >= x+w || r.right <= x || r.bottom <= y || r.top >= y+h) continue
      if (cells.length === 2) return
      cells.push({ index, rect:box(r), opacity })
    }
    return {source,version,clip:box(viewport),cells,count:faces.length}
  }
  function close() {
    resize.disconnect()
    observer.disconnect()
    root.removeEventListener('load',invalidate,true)
    document.fonts?.removeEventListener('loadingdone',invalidate)
    source.width = source.height = 0
    sheets.delete(root)
  }
  return {read,clients,close}
}

export function watchSlides(root: Element, notify: () => void) {
  let sheet = sheets.get(root)
  if (!sheet) sheets.set(root, sheet = createSheet(root))
  sheet.clients.add(notify)
  return {
    read: sheet.read,
    dispose() {
      sheet.clients.delete(notify)
      if (!sheet.clients.size) sheet.close()
    },
  }
}

// Per WebGL context. Bound memory even if several carousels stay mounted.
type Picture = {tex: WebGLTexture | null; w: number; h: number}
export function slideTextures(gl: WebGL2RenderingContext, upload: (pic:Picture,source:HTMLCanvasElement,mip:boolean)=>unknown) {
  const cache = new Map<HTMLCanvasElement,Picture & {version:number}>()
  const owners = new Map<object,HTMLCanvasElement>()
  const evict = (source:HTMLCanvasElement) => {
    const old = cache.get(source)
    if (old) gl.deleteTexture(old.tex)
    cache.delete(source)
  }
  function release(owner:object) {
    const old = owners.get(owner)
    if (!old) return
    owners.delete(owner)
    for(const source of owners.values()) if(source===old) return
    evict(old)
  }
  function bind(owner:object, frame:SlideFrame) {
    const {source,version} = frame
    if(owners.get(owner)!==source) {
      release(owner)
      owners.set(owner,source)
    }
    const pic = cache.get(source) ?? {tex:null,w:0,h:0,version:0}
    cache.delete(source)
    // At most two one-megapixel RGBA textures plus their mip chains.
    if (cache.size>=2) evict(cache.keys().next().value!)
    cache.set(source,pic)
    if(pic.version!==version) {
      upload(pic,source,true)
      pic.version=version
    } else gl.bindTexture(gl.TEXTURE_2D,pic.tex)
  }
  return {release,bind}
}
