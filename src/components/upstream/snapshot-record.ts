// Liquid Glass UI, MIT. Compare the *actual* 2D calls of a single backdrop.
// Only the private backdrop canvas gets a recorder. The normal drawDom path,
// including its async image, font, origin and pinned-element checks, is intact.
type Word = string | number

class RecordedGradient {
  constructor(readonly native: CanvasGradient, readonly id: number, readonly owner: SnapshotRecord) {}
  addColorStop(offset: number, color: string) {
    try {
      this.native.addColorStop(offset, color)
      this.owner.command('stop', this.id, offset, color)
    } catch (err) {
      this.owner.reject()
      throw err
    }
  }
}

// A small forwarding surface for the CSS box operations in drawDom. Unknown
// properties and operations pass through but disqualify this picture, including
// paths, text, images, video, live canvases, masking and backdrop filters.
function recordingContext(ctx: CanvasRenderingContext2D, log: SnapshotRecord): CanvasRenderingContext2D {
  const passthrough = new Proxy(ctx, {
    get(target, key) {
      log.reject()
      const value = Reflect.get(target, key, target)
      return typeof value === 'function' ? value.bind(target) : value
    },
    set(target, key, value) {
      log.reject()
      return Reflect.set(target, key, value, target)
    },
  })
  const face = Object.create(passthrough)
  for (const name of ['save', 'restore', 'beginPath', 'fill', 'stroke', 'clip', 'translate', 'scale',
    'moveTo', 'lineTo', 'fillRect', 'roundRect', 'setLineDash', 'createLinearGradient', 'createRadialGradient'] as const) {
    const fn = ctx[name]
    const gradient = name === 'createLinearGradient' || name === 'createRadialGradient'
    Object.defineProperty(face, name, { value(...args: unknown[]) {
      try {
        const result = Reflect.apply(fn, ctx, args)
        log.call(name, args)
        if (gradient) return new RecordedGradient(result as CanvasGradient, ++log.gradients, log)
        return result
      } catch (err) {
        log.reject()
        throw err
      }
    } })
  }
  for (const name of ['globalAlpha', 'lineWidth', 'fillStyle', 'strokeStyle'] as const) {
    Object.defineProperty(face, name, {
      get() {
        log.reject()
        return ctx[name]
      },
      set(value: unknown) {
        if (value instanceof RecordedGradient) {
          if (value.owner !== log) log.reject()
          Reflect.set(ctx, name, value.native)
          log.command(name, 'gradient', value.id)
        } else {
          Reflect.set(ctx, name, value)
          // Include the effective state. A browser can ignore invalid CSS.
          log.call(name, [value, ctx[name]])
        }
      },
    })
  }
  return face
}

export class SnapshotRecord {
  readonly context: CanvasRenderingContext2D
  private readonly words: Word[] = []
  private index = -1
  private comparing = false
  private ready = false
  waiting = false
  private cooldown = 0
  gradients = 0

  constructor(private readonly source: CanvasRenderingContext2D) {
    this.context = recordingContext(source, this)
  }

  start() {
    // Once a walk changes or encounters a dynamic source, take the native
    // path for the next 22 walks. Re-establish a baseline before comparing.
    if (this.cooldown > 0) {
      this.cooldown--
      return
    }
    this.comparing = this.ready
    this.ready = this.waiting = false
    if (!this.comparing) this.words.length = 0
    this.index = 0
    this.gradients = 0
    return this
  }

  reject() {
    this.index = -1
  }

  private word(value: Word) {
    if (this.index < 0) return
    if (this.index >= 512 || (typeof value === 'string' ? value.length > 512 : !Number.isFinite(value))) return this.reject()
    if (this.comparing) {
      if (!Object.is(this.words[this.index], value)) return this.reject()
    } else this.words.push(value)
    this.index++
  }

  command(...values: Word[]) {
    if (this.index < 0) return
    for (const value of values) this.word(value)
  }

  call(name: string, args: unknown[]) {
    if (this.index < 0) return
    this.word(name)
    this.word(args.length)
    for (const a of args) {
      if (typeof a === 'string' || typeof a === 'number') this.word(a)
      else if (Array.isArray(a) && (name === 'roundRect' || name === 'setLineDash')) {
        this.command('array', a.length)
        for (const p of a) {
          if (typeof p === 'number') this.word(p)
          else if (name === 'roundRect' && typeof p?.x === 'number' && typeof p?.y === 'number') this.command('point', p.x, p.y)
          else return this.reject()
        }
      } else return this.reject()
    }
  }

  finish(back: CanvasRenderingContext2D, read: string, fill: string, reuse: boolean) {
    // The staging canvas is shared by unrelated views. Include the state
    // affecting its clear-colour fill and drawImage at the device offset.
    if (this.index >= 0) {
      if (this.source.isContextLost?.() || back.isContextLost?.()) this.reject()
      this.command('compose', read, fill, back.globalAlpha, back.globalCompositeOperation, back.filter,
        back.shadowColor, back.shadowBlur, back.shadowOffsetX, back.shadowOffsetY, +back.imageSmoothingEnabled,
        back.imageSmoothingQuality, this.source.globalCompositeOperation, this.source.filter,
        this.source.shadowColor, this.source.shadowBlur, this.source.shadowOffsetX, this.source.shadowOffsetY,
        this.source.lineJoin, this.source.lineCap, this.source.miterLimit, this.source.lineDashOffset)
    }
    if (this.index < 0 || this.index !== this.words.length) {
      this.words.length = 0
      this.cooldown = 22
      return false
    }
    this.ready = this.comparing && reuse
    this.waiting = !this.ready
    return this.ready
  }

  // The engine may keep a texture only after the recorded walk was submitted.
  drawn() {
    if (this.waiting) {
      this.ready = true
      this.waiting = false
    }
  }
}
