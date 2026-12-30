// Let the browser process submitted work between frames. A fence reports GPU
// progress, not link success. Callers still check LINK_STATUS before use.
export function afterGpuWork(gl: WebGL2RenderingContext) {
  let fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
  gl.flush()
  const cancel = () => {
    if (fence) gl.deleteSync(fence)
    fence = null
  }
  return Object.assign(() => {
    if (!fence || gl.isContextLost()) return true
    if (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) return false
    cancel()
    return true
  }, { cancel })
}

type LinkCheck = (() => boolean) & { cancel?: () => void }

export function linkWhenReady(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  program: WebGLProgram,
  parallel = gl.getExtension('KHR_parallel_shader_compile'),
): LinkCheck {
  gl.linkProgram(program)
  if (parallel) return () => !!gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)
  if ('fenceSync' in gl) return afterGpuWork(gl)
  // WebGL1 without KHR has no nonblocking status query. Submit now and
  // leave the final check to the first animation frame, outside the press.
  gl.flush()
  return () => true
}

/** Transitions poll on their own frames. A stalled driver must not hold a page inert. */
export function linkTransition(gl: WebGLRenderingContext | WebGL2RenderingContext, program: WebGLProgram) {
  const complete = linkWhenReady(gl, program)
  let deadline = 0
  let result: boolean | null = null
  const cancel = () => {
    complete.cancel?.()
    result = false
  }
  const poll = () => {
    if (result !== null) return result
    if (!gl.isContextLost()) {
      if (complete()) return result = !!gl.getProgramParameter(program, gl.LINK_STATUS)
      const now = performance.now()
      if (!deadline) deadline = now + 4000
      if (now < deadline) return null
    }
    cancel()
    return false
  }
  return { poll, cancel }
}
