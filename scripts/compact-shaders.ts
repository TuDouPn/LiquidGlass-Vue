import type { Plugin } from 'vite'

// Keep line numbers for driver diagnostics and the newline after #version
// where the engine inserts its feature flags. Leave interpolated shaders alone.
export function compactShaders(): Plugin {
  return {
    name: 'compact-glass-shaders',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      if (!id.includes('/src/components/upstream/') || !id.endsWith('.ts')) return
      const result = code.replace(/`(?:#version 300 es|\nprecision mediump float;)[^`]*`/g, shader => {
        if (shader.includes('${') || shader.includes('\\') || shader.includes('/*')) return shader
        return shader.replace(/(?:^[ \t]*\/\/[^\n]*\n)+/gm, block => {
          if (/copyright|license|\bMIT\b|github\.com|\/\/!/i.test(block)) return block
          return block.replace(/[^\n]/g, '')
        }).replace(/^[ \t]+|[ \t]+$/gm, '')
      })
      if (result !== code) return { code: result, map: null }
    },
  }
}
