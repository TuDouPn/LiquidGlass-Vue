// Run after perf/kit/check-package.mjs created an npm consumer. This script
// doesn't install anything or alter that project. It tests the installed
// dependency tree in an isolated directory outside this repository.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import ts from 'typescript'
import vue from '@vitejs/plugin-vue'
import { build, preview } from 'vite'

const { values: args } = parseArgs({ options: {
  consumer: { type: 'string' }, project: { type: 'string', default: '.' }, out: { type: 'string' },
  'strict-tree': { type: 'boolean' }, 'no-browser': { type: 'boolean' }, keep: { type: 'boolean' },
} })
assert.ok(args.consumer && args.out, 'Pass --consumer <installed-dir> --out <fresh-report-dir>')
const { launch, openTab, PHONE } = await import(pathToFileURL(resolve('perf/lib/cdp.mjs')))
const read = file => readFileSync(file, 'utf8')
const source = resolve(args.project)
const out = resolve(args.out)
const pkg = JSON.parse(read(join(source, 'package.json')))
assert.equal(pkg.name, '@thegw/liquidglass-vue')
assert.ok(!existsSync(join(out, 'review.json')), 'Use a fresh report directory')
mkdirSync(out, { recursive: true })
// Vite resolves symlinks in HTML entry paths, including macOS's /var -> /private/var.
const temp = realpathSync(tmpdir())
const root = mkdtempSync(join(temp, 'glass-consumer-'))
const installed = join(root, 'node_modules', pkg.name)
const result = { version: pkg.version, node: process.version, installedFrom: args.consumer, issues: [] }
const issue = (pass, reason) => { if (!pass) result.issues.push(reason) }
const save = () => writeFileSync(join(out, 'review.json'), JSON.stringify(result, null, 2) + '\n')
const run = (cmd, ...params) => {
  const p = spawnSync(process.execPath, [cmd, ...params], { cwd: root, encoding: 'utf8', windowsHide: true,
    env: { ...process.env, NODE_ENV: 'production', NODE_PATH: '' }, maxBuffer: 4 << 20 })
  if (p.error) throw p.error
  return { ok: p.status === 0, out: p.stdout, stderr: p.stderr }
}
const jsType = (n, t) => t === 'type' ? 'type ' + n : n
function validateManifest() {
  const manifest = JSON.parse(read(join(installed, 'package.json')))
  for (const field of ['name', 'version', 'types', 'exports', 'sideEffects', 'peerDependencies', 'dependencies']) {
    assert.deepEqual(manifest[field], pkg[field], 'Consumer mismatch in ' + field)
  }
  const files = readdirSync(join(source, 'dist-lib'), { recursive: true, withFileTypes: true })
    .filter(d => d.isFile()).map(d => join(d.parentPath, d.name).slice(join(source,'dist-lib').length + 1))
  const mismatch = files.filter(f => {
    const target = join(installed, 'dist-lib', f)
    return !existsSync(target) || !readFileSync(target).equals(readFileSync(join(source, 'dist-lib', f)))
  })
  const missing = ['LICENSE', 'LICENSE.upstream'].filter(f => !existsSync(join(installed, f)))
  const entryPoints = [pkg.types, ...Object.values(pkg.exports).flatMap(s => Object.values(s))]
  for (const spec of entryPoints) assert.ok(existsSync(join(installed, spec)), 'Missing entry ' + spec)
  result.tarball = { files: files.length, mismatch, missing, entryPoints }
  issue(!mismatch.length, 'Installed dist-lib differs from project build')
  issue(!missing.length, 'Missing license files')
  const src = join(source, 'src/components/index.ts')
  const ast = ts.createSourceFile(src, read(src), ts.ScriptTarget.Latest, true)
  const names = {}
  for (const stmt of ast.statements) {
    if (!ts.isExportDeclaration(stmt)) continue
    assert.ok(stmt.exportClause && ts.isNamedExports(stmt.exportClause), 'Review the changed public exports')
    for (const spec of stmt.exportClause.elements) names[spec.name.text] = (stmt.isTypeOnly || spec.isTypeOnly) ? 'type' : 'value'
  }
  const expected = Object.keys(names).filter(n => names[n] === 'value').sort()
  const api = run('--input-type=module','-e',`
    import * as api from '@thegw/liquidglass-vue'
    import {existsSync} from 'node:fs'
    if (!existsSync(new URL(import.meta.resolve('@thegw/liquidglass-vue/style.css')))) throw Error('Missing CSS')
    const present = Object.keys(api).filter(k => api[k] !== undefined && api[k] !== null).sort()
    process.stdout.write(JSON.stringify(present))
  `)
  assert.ok(api.ok, api.stderr)
  const actual = JSON.parse(api.out)
  result.api = { actual, missing: expected.filter(n => !actual.includes(n)), extra: actual.filter(n => !expected.includes(n)),
    types: Object.keys(names).filter(n => names[n] === 'type') }
  issue(!result.api.missing.length && !result.api.extra.length, 'Runtime exports differ from source')
  writeFileSync(join(root, 'types.ts'), `
import '@thegw/liquidglass-vue/style.css'
import { ${Object.entries(names).map(([n,t]) => jsType(n,t)).join(', ')} } from '@thegw/liquidglass-vue'
type SelectProps = InstanceType<typeof GlassSelect>['$props']
const correct: SelectProps = {label:'Theme',modelValue:null,options:[],surface:'hybrid'}
const layer: GlassOptics = {dark:{tint:0,tintColor:'#987654'}}
const release: GlassView['releaseOffscreen'] = () => {}
// @ts-expect-error A mode outside the public union must be rejected.
const wrong: GlassSurface = 'neon'
// @ts-expect-error Slider values must be numeric.
const wrongValue: InstanceType<typeof GlassSlider>['$props'] = {modelValue:'wrong'}
`)
  const compilerOptions = { target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler',
    strict: true, skipLibCheck: false, types: [], noEmit: true, noUncheckedSideEffectImports: true, verbatimModuleSyntax: true }
  writeFileSync(join(root,'tsconfig.json'), JSON.stringify({ compilerOptions, include: ['types.ts','App.vue'] }))
  const t = run(resolve('node_modules/vue-tsc/bin/vue-tsc.js'), '--pretty', 'false')
  result.vueTsc = { ok: t.ok, diagnostics: (t.out + t.stderr).replaceAll(root, '<consumer>') }
  issue(t.ok, 'Downstream Vue SFC type check failed')
  save()
}

const common = { root, configFile: false, publicDir: false, logLevel: 'error' }
const listAssets = dir => readdirSync(dir, { recursive: true }).filter(file => /\.(?:[cm]?js|css)$/.test(file))
const bytes = (dir, files) => files.reduce((s, file) => s + readFileSync(join(dir, file)).byteLength, 0)
async function checkBuild() {
  const helper = join(root,'tree')
  await build({ ...common, build: { outDir: helper, minify: true,
    lib: { entry: join(root, 'quick.js'), formats: ['es'], fileName: () => 'quick.js' } } })
  const files = listAssets(helper)
  const code = files.map(f => read(join(helper, f))).join('\n')
  const treeRun = run('--input-type=module', '-e', "import value from './tree/quick.js';process.stdout.write(String(value))")
  const residue = files.some(f => /\.css$|runtime-/.test(f)) || /#version 300 es|uBlurShift|["']GlassSlider["']/.test(code)
  result.tree = { files, bytes: bytes(helper, files), residue, value: treeRun.out, stderr: treeRun.stderr }
  issue(treeRun.ok && Number(treeRun.out) === 2.12, 'Data-only import failed')
  if (args['strict-tree']) issue(!residue, 'Data-only build retained shader, control or CSS assets')

  await build({ ...common, plugins: [vue()], build: { ssr: join(root, 'server.js'), outDir: 'server',
    rollupOptions: { output: { entryFileNames: 'server.mjs' } } } })
  const ssr = run('server/server.mjs')
  result.ssr = { ok: ssr.ok, bytes: Buffer.byteLength(ssr.out), stderr: ssr.stderr }
  save()
  assert.ok(ssr.ok, ssr.stderr)
  issue(ssr.stderr.trim() === '', 'SSR warnings')
  for (const marker of ['Count 40','type="range"','Alpha','data-glass-panel-gray','--glass-panel-tint','40-one']) {
    issue(ssr.out.includes(marker), 'Missing server marker ' + marker)
  }
  writeFileSync(join(out, 'ssr.html'), ssr.out)
  writeFileSync(join(root, 'index.html'), `<!doctype html><html lang="en" class="dark">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="data:,"><style>body{margin:0;background:#111;color:white}</style></head>
<body><div id="app">${ssr.out}</div><script type="module" src="./client.js"></script></body></html>`)
  await build({ ...common, plugins: [vue()], define: { __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: true } })
  const dir = join(root, 'dist')
  const assets = listAssets(dir)
  const css = assets.filter(f => f.endsWith('.css')).map(f => read(join(dir, f))).join('\n')
  result.assets = { assets, bytes: bytes(dir, assets), css: Buffer.byteLength(css) }
  for (const selector of ['.glass-native', 'data-glass-panel-gray', '--glass-panel-color']) {
    issue(css.includes(selector), 'Missing downstream CSS ' + selector)
  }
  save()
}

async function hydrate(browser, url, fallback) {
  const name = fallback ? 'css' : 'webgl'
  const disable = `(() => {
    for (const Canvas of [HTMLCanvasElement, window.OffscreenCanvas]) {
      if (!Canvas) continue
      const get = Canvas.prototype.getContext
      Canvas.prototype.getContext = function(kind,...args) {
        return kind === 'webgl2' || kind === 'webgl' ? null : get.call(this,kind,...args)
      }
    }
  })()`
  const tab = await openTab(browser,{ phone:{...PHONE,dpr:2}, theme:'dark', inject: fallback ? [disable] : [] })
  const { send, evaluate, waitFor, touch } = tab
  const errors = []
  const state = result[name] = { errors }
  tab.on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.exception?.description ?? e.exceptionDetails.text))
  tab.on('Runtime.consoleAPICalled', e => {
    if (e.type === 'error' || e.type === 'warning') errors.push([e.type, ...e.args.map(v => v.value ?? v.description)])
  })
  tab.on('Network.responseReceived', ({response:r}) => { if (r.status >= 400) errors.push([r.status,r.url]) })
  async function tap(selector) {
    const xy = await evaluate(`(()=>{
      const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect()
      return [r.left+r.width/2, r.top+r.height/2]
    })()`)
    await touch('touchStart', ...xy)
    await touch('touchEnd')
  }
  try {
    await tab.goto(url)
    await waitFor('!!window.hydration', 12000)
    state.hydration = await evaluate('hydration')
    issue(state.hydration.replaced.length === 0 && state.hydration.state === '40-one', name + ' hydration replaced DOM or changed state')
    if (!fallback) {
      await waitFor(`document.querySelector('#inc')?.hasAttribute('data-glass-ready') &&
        document.querySelector('[data-slot=slider-track] canvas')?.width > 0 &&
        !document.querySelector('[data-slot=slider-track] > span[aria-hidden]')`, 60000)
    }
    state.styles = await evaluate(`(()=>{
      const panel = document.querySelector('[data-glass-accordion-item]')
      const style = getComputedStyle(panel)
      const track = document.querySelector('[data-slot=slider-track]')
      const scratch = document.createElement('canvas').getContext('2d')
      scratch.fillStyle = style.backgroundColor
      scratch.fillRect(0, 0, 1, 1)
      const button = document.querySelector('#inc')
      return { buttonHeight: button.getBoundingClientRect().height, ready:button.hasAttribute('data-glass-ready'),
        background:style.backgroundColor, rgba:[...scratch.getImageData(0,0,1,1).data],
        tint:style.getPropertyValue('--glass-panel-tint').trim(),
        trackWidth:track.offsetWidth, fallback: !!track.querySelector(':scope > span[aria-hidden]') }
    })()`)
    const css = state.styles
    issue(css.buttonHeight >= 38 && css.buttonHeight <= 44 && css.trackWidth > 200, name + ' layout or CSS')
    issue(css.fallback === fallback && css.ready !== fallback, name + ' fallback state')
    if (fallback) {
      issue(css.tint === '70%' && css.rgba.every((v, i) => Math.abs(v - [51,51,51,179][i]) <= 1),
        'Dark fallback should retain #333 at 70%')
    }
    await tap('#inc')
    await waitFor('document.querySelector("output").textContent==="41-one"')
    await evaluate('document.querySelector("[role=slider]").focus({preventScroll:true})')
    for (const type of ['rawKeyDown','keyUp']) {
      await send('Input.dispatchKeyEvent',{type, key:'ArrowRight', code:'ArrowRight', windowsVirtualKeyCode:39})
    }
    await waitFor('document.querySelector("output").textContent==="42-one"')
    await tap('[data-slot=select-trigger]')
    await waitFor(`[...document.querySelectorAll('[role=option]')].some(el=>el.getClientRects().length && el.textContent.trim()==='Beta' && el.querySelector('[title="SECOND"]') && Number(getComputedStyle(el).opacity)===1)`)
    await evaluate(`[...document.querySelectorAll('[role=option]')].find(el=>el.getClientRects().length && el.textContent.trim()==='Beta').click()`)
    await waitFor('document.querySelector("output").textContent==="42-two"')
    state.after = await evaluate('({output:document.querySelector("output").textContent,warnings:hydration.warnings})')
    issue(!state.after.warnings.length, name + ' Vue warnings')
  } catch (e) {
    state.failed = String(e)
    issue(false, name + ' interaction or rendering fault')
  } finally {
    const shot = await send('Page.captureScreenshot',{format:'png'}).catch(()=>null)
    if (shot) writeFileSync(join(out, name + '.png'),Buffer.from(shot.data,'base64'))
    issue(!errors.length, name + ' page errors')
    await tab.close()
    save()
  }
}

try {
  cpSync(join(import.meta.dirname,'fixture'),root,{recursive:true})
  cpSync(resolve(args.consumer,'node_modules'),join(root,'node_modules'),{recursive:true,dereference:true})
  writeFileSync(join(root, 'package.json'),JSON.stringify({name:'glass-preflight',type:'module',private:true}))
  validateManifest()
  await checkBuild()
  if (!args['no-browser']) {
    const server = await preview({...common,preview:{host:'127.0.0.1',port:0}})
    let browser
    try {
      browser = await launch()
      for (const fallback of [false,true]) await hydrate(browser,server.resolvedUrls.local[0],fallback)
    } finally {
      await browser?.close()
      await server.close()
    }
  }
} catch (e) {
  result.issues.push(String(e).replaceAll(root,'<consumer>'))
  throw e
} finally {
  save()
  console.log('SSR / Vue / tree / client', result.ssr?.ok, result.vueTsc?.ok, result.tree,
    result.webgl?.after?.output, result.css?.after?.output, result.issues)
  if (args.keep) console.log('Consumer retained at',root)
  else {
    assert.equal(dirname(resolve(root)),temp)
    assert.match(basename(root),/^glass-consumer-[a-zA-Z0-9]{6}$/)
    rmSync(root,{ recursive:true, force:true, maxRetries:4, retryDelay:150 })
  }
}
if (result.issues.length) process.exitCode = 1
