// vue-tsc mirrors source imports. ESM consumers need explicit extensions in
// declarations, even though the actual runtime is bundled by Vite.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import ts from 'typescript'

const root = resolve('dist-lib')
for (const file of readdirSync(root, { recursive: true })) {
  if (!file.endsWith('.d.ts')) continue
  const path = resolve(root, file)
  const original = readFileSync(path, 'utf8')
  // Styles have a public subpath. The original Tailwind input is not shipped.
  let code = file === 'index.d.ts'
    ? original.replace(/^import ['"]\.\/upstream-utilities\.css['"];?\r?\n/m, '')
    : original
  const imports = ts.preProcessFile(code).importedFiles
  for (const { fileName, pos } of imports.reverse()) {
    if (!fileName.startsWith('.') || fileName.endsWith('.js')) continue
    if (!existsSync(resolve(dirname(path), fileName + '.d.ts'))) {
      throw new Error(`Unresolved declaration in ${file}: ${fileName}`)
    }
    const start = pos + 1
    const end = start + fileName.length
    if (code.slice(start, end) !== fileName) throw new Error('Unexpected declaration import in ' + file)
    code = code.slice(0, end) + '.js' + code.slice(end)
  }
  if (code !== original) writeFileSync(path, code)
}
writeFileSync(resolve(root, 'style.css.d.ts'), 'export {}\n')
