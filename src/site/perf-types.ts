export interface PerfLimit {
  pictures: number
  uploads: number
  contexts: number
  lateFrames: number
}

export interface PerfPage {
  slug: string
  path: string
  ok: boolean
  error: string | null
  pictures: number | null
  uploads: number | null
  contexts: number | null
  depth: number | null
  lateFrames: number | null
  gapP95: number | null
  inputToFrame: number | null
  glErrors: number | null
  consoleErrors: number | null
  verified?: boolean
  samples?: number
  limit: PerfLimit | null
}

export interface PerfPixel {
  name: string
  restFrames: number
  restBad: number
  restPixels: number
  restCanvases: number
  motionFrames: number
  motionBad: number
  motionPixels: number
  motionCanvases: number
  first: string | null
}

export interface PerfReport {
  generatedAt: string
  commit: string
  dirty: boolean
  profile: string
  host: string
  runs: number
  framePages: string[]
  staticBuild: { ok: boolean; detail: string }
  pages: PerfPage[]
  pixels: PerfPixel[]
}
