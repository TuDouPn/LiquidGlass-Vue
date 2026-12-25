// Let the browser process submitted work between frames. A fence reports GPU
// progress, not link success. Callers still check LINK_STATUS before use.
export function afterGpuWork(gl: WebGL2RenderingContext) {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
  gl.flush()
  return () => {
    if (!fence || gl.isContextLost()) return true
    if (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) return false
    gl.deleteSync(fence)
    return true
  }
}

export function linkWhenReady(gl: WebGL2RenderingContext, program: WebGLProgram) {
  const parallel = gl.getExtension('KHR_parallel_shader_compile')
  gl.linkProgram(program)
  // Without KHR, avoid querying status while older draws are still queued.
  return parallel
    ? () => !!gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)
    : afterGpuWork(gl)
}
