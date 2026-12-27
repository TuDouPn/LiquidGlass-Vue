// node perf/kit/package-consumer/peer.mjs <local.tgz> <report-directory>
// Use the checkout's compiler, but resolve every consumer dependency in a
// fresh ESM project outside the checkout. No link, alias or registry upload.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'

const [archive, destination] = process.argv.slice(2)
if (!archive || !destination || !/\.tgz$/i.test(archive)) throw Error('Expected <local.tgz> <report-directory>')
const read = file => JSON.parse(readFileSync(file, 'utf8'))
const project = realpathSync(join(import.meta.dirname, '../../..'))
const pkg = read(join(project, 'package.json'))
const locked = read(join(project, 'package-lock.json')).packages['node_modules/vue'].version
if (pkg.name !== '@thegw/liquidglass-vue' || pkg.peerDependencies.vue !== '^3.5.0') {
  throw Error('Review the package name and minimum Vue peer in this check')
}
const ts = join(project, 'node_modules/typescript')
const npm = [
  process.env.npm_execpath,
  join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js'),
  join(dirname(process.execPath), '../lib/node_modules/npm/bin/npm-cli.js'),
  join(dirname(process.execPath), '../share/nodejs/npm/bin/npm-cli.js'),
].find(file => file && /npm-cli\.js$/i.test(file) && existsSync(file))
if (!npm) throw Error('Set npm_execpath to npm-cli.js')
const inside = (folder, file) => {
  const path = relative(folder, file)
  return path !== '..' && !path.startsWith('..' + sep) && !isAbsolute(path)
}
const temp = realpathSync(tmpdir())
if (inside(project, temp)) throw Error('Choose an OS temporary directory outside the checkout')
const input = realpathSync(archive)
const digest = createHash('sha512').update(readFileSync(input)).digest('base64')
const out = resolve(destination, 'peer.json')
mkdirSync(dirname(out), { recursive: true })
if (existsSync(out)) throw Error('Choose a fresh output directory')
const report = {
  package: pkg.name, version: pkg.version, integrity: 'sha512-' + digest,
  node: process.version, typescript: read(join(ts, 'package.json')).version,
  valid: false, cases: [],
}
const save = () => writeFileSync(out, JSON.stringify(report, null, 2) + '\n')

const sample = `
import '@thegw/liquidglass-vue/style.css'
import { GlassSelect, GlassSlider, getGlassEngine, type GlassView, type GlassSurface } from '@thegw/liquidglass-vue'
const surface: GlassSurface = 'hybrid'
const select: InstanceType<typeof GlassSelect>['$props'] = {label:'City',modelValue:null,options:[],surface}
const slider: InstanceType<typeof GlassSlider>['$props'] = {modelValue:40}
const idle: Pick<GlassView, 'visible' | 'releaseOffscreen'> = {visible:false}
let snapshot: HTMLCanvasElement | undefined
idle.releaseOffscreen = () => { snapshot = undefined }
idle.releaseOffscreen?.()
getGlassEngine()?.wake()

// GlassLens is the component export. Derive the renderer shape through GlassView.
type Lens = NonNullable<ReturnType<GlassView['lens']>>
type Paint = NonNullable<Lens['refraction']>['paint']
const single: Paint = (back, _front = back, reuse = false) => {
  if (reuse && snapshot) return false
  if (snapshot) back.drawImage(snapshot, 0, 0)
}
declare const dirty: {back:boolean, front:boolean}
const both: Paint = (back, front, reuse) => {
  if (reuse && !dirty.back && !dirty.front) return false
  if (!reuse || dirty.back) back.fillRect(0, 0, 16, 16)
  if (!reuse || dirty.front) front.fillText('Ready', 0, 12)
  if (reuse && !dirty.front) return 'back' as const
  if (reuse && !dirty.back) return 'front' as const
}
declare const ctx: CanvasRenderingContext2D
single(ctx, ctx)
both(ctx, ctx, true)
// @ts-expect-error Only a boolean is accepted as the reuse flag.
both(ctx, ctx, 'yes')
// @ts-expect-error A painter cannot signal an unknown texture layer.
const invalid: Paint = () => 'middle' as const
// @ts-expect-error The engine invokes releaseOffscreen with no arguments.
idle.releaseOffscreen = (canvas: HTMLCanvasElement) => { canvas.width = 0 }
`

const server = `
import { createSSRApp, h, version } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { GlassButton, GlassSlider, GlassSelect, GlassAccordion, GlassSurfaceProvider, getGlassEngine } from '@thegw/liquidglass-vue'
import { readFileSync, realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { sep } from 'node:path'
const local = realpathSync('./node_modules') + sep
for (const name of ['vue','vue/server-renderer','@ui-sdk/vue/select','@ui-sdk/core/select','@thegw/liquidglass-vue','@thegw/liquidglass-vue/style.css']) {
  if (!realpathSync(fileURLToPath(import.meta.resolve(name))).startsWith(local)) throw Error('external-resolution')
}
const css = readFileSync(new URL(import.meta.resolve('@thegw/liquidglass-vue/style.css')), 'utf8')
const render = () => renderToString(createSSRApp({
  render: () => h(GlassSurfaceProvider, {surface:'hybrid'}, {default:() => [
    h(GlassButton, {}, {default:()=>'Count 40'}),
    h(GlassSlider, {label:'Opacity',modelValue:40}),
    h(GlassSelect, {label:'City',modelValue:'one',options:[{value:'one',label:'Alpha'}]}),
    h(GlassAccordion, {items:[{value:'first',title:'Panel',content:'Details'}]}),
  ]}),
}))
const cold = getGlassEngine() === null
const first = await render()
const second = await render()
const markers = ['Count 40','type="range"','Alpha','data-glass-panel-gray','--glass-panel-tint']
process.stdout.write(JSON.stringify({
  vue:version, bytes:Buffer.byteLength(first), local:true,
  css:css.includes('.glass-native') && css.includes('--glass-panel-color'),
  markup:markers.every(x=>first.includes(x)), stable:first===second,
  noEngine:cold && getGlassEngine()===null,
}))
`

function run(root, file, args) {
  return spawnSync(process.execPath, [file, ...args], {
    cwd: root, windowsHide: true, encoding: 'utf8', maxBuffer: 8 << 20,
    env: { ...process.env, NODE_ENV: 'production', NODE_PATH: '', NODE_OPTIONS: '' },
  })
}
// Do not archive console output, URLs, absolute paths, or npm log locations.
function status(p) {
  const text = (p.stderr ?? '') + '\n' + (p.stdout ?? '')
  const code = p.error?.code ?? text.match(/(?:npm (?:error|ERR!) code |\bcode: ['"]|Error \[)([A-Z][A-Z0-9_]+)/)?.[1]
  return { exit: p.status, ...(code && /^[A-Z0-9_]+$/.test(code) ? { code } : {}) }
}
function typeCheck(root, mode) {
  const compilerOptions = {
    moduleResolution: mode, module: mode === 'NodeNext' ? mode : 'ESNext',
    target: 'ES2022', lib: ['ES2022', 'DOM', 'DOM.Iterable'], types: [],
    strict: true, skipLibCheck: false, noUncheckedSideEffectImports: true,
    verbatimModuleSyntax: true, noEmit: true,
  }
  writeFileSync(join(root, 'tsconfig.json'), JSON.stringify({ compilerOptions, files:['consumer.ts'] }))
  const p = run(root, join(ts, 'bin/tsc'), ['--pretty','false','--listFiles'])
  const lines = ((p.stdout ?? '') + '\n' + (p.stderr ?? '')).split(/\r?\n/).map(s => s.trim())
  const errors = lines.flatMap(line => {
    const match = line.match(/^(?:(.+?)\((\d+),(\d+)\): )?error (TS\d+):/)
    if (!match) return []
    const file = basename(match[1] || '')
    return [{ code:match[4], ...(file && /^[\w.-]+$/.test(file) ? { file, line:Number(match[2]), column:Number(match[3]) } : {}) }]
  })
  const files = lines.filter(name => isAbsolute(name) && /\.d\.[mc]?ts$/i.test(name)).map(file => resolve(file))
  const modules = join(root, 'node_modules')
  const external = files.filter(file => !inside(modules,file) && !inside(join(ts,'lib'),file)).length
  const loaded = entry => files.some(file => relative(join(modules,pkg.name,entry), file) === '')
  const declarations = loaded(pkg.types) && loaded(pkg.exports['./style.css'].types)
  const vue = files.some(file => inside(join(modules,'vue'),file))
  return { ...status(p), ok: p.status === 0 && !errors.length && declarations && vue && !external,
    declarations, vue, external, count:errors.length, diagnostics: errors.slice(0,12) }
}

for (const [name, version] of [['locked',locked],['minimum','3.5.0']]) {
  const item = { name, vue:version, ok:false }
  report.cases.push(item)
  const root = mkdtempSync(join(temp,'glass-peer-'))
  let stage = 'prepare'
  try {
    copyFileSync(input, join(root,'candidate.tgz'))
    writeFileSync(join(root,'package.json'), JSON.stringify({
      name:'glass-peer-test', private:true, type:'module',
      dependencies:{[pkg.name]:'file:./candidate.tgz',vue:version},
    }))
    stage = 'install'
    const install = run(root,npm,['install','--ignore-scripts','--no-audit','--no-fund','--prefer-offline',
      '--package-lock=true','--strict-peer-deps','--fetch-retries=2','--fetch-retry-mintimeout=1000'])
    item.install = status(install)
    if (install.status !== 0) throw Error()
    stage = 'versions'
    const lock = read(join(root,'package-lock.json')).packages
    const versions = {[pkg.name]:pkg.version,vue:version,'@vue/server-renderer':version,...pkg.dependencies}
    item.installed = {}
    for (const [dep, expected] of Object.entries(versions)) {
      const actual = read(join(root,'node_modules',dep,'package.json')).version
      if (!/^[\w.+-]+$/.test(actual)) throw Error()
      item.installed[dep] = actual
      if (actual !== expected) throw Error()
    }
    item.integrity = lock['node_modules/'+pkg.name]?.integrity === report.integrity
    if (!item.integrity) throw Error()
    stage = 'types'
    writeFileSync(join(root,'consumer.ts'),sample)
    item.types = {}
    for (const mode of ['Bundler','NodeNext']) item.types[mode] = typeCheck(root,mode)
    stage = 'ssr'
    writeFileSync(join(root,'server.mjs'),server)
    const p = run(root,'server.mjs',[])
    item.ssr = { ...status(p), clean: !p.stderr?.trim() }
    if (p.status !== 0) throw Error()
    const ssr = JSON.parse(p.stdout)
    for (const k of ['local','css','markup','stable','noEngine']) item.ssr[k] = ssr[k] === true
    item.ssr.versionMatches = ssr.vue === version
    item.ssr.bytes = Number(ssr.bytes)
    item.ssr.ok = item.ssr.bytes > 0 && ['local','css','markup','stable','noEngine','clean','versionMatches'].every(k=>item.ssr[k])
    item.ok = item.ssr.ok && Object.values(item.types).every(t=>t.ok)
  } catch {
    item.failure = stage
  } finally {
    try {
      if (dirname(root) !== temp || !/^glass-peer-[a-zA-Z0-9]{6}$/.test(basename(root)) ||
          lstatSync(root).isSymbolicLink() || realpathSync(root) !== root) throw Error()
      rmSync(root,{recursive:true,force:true,maxRetries:4,retryDelay:150})
      item.cleaned = true
    } catch {
      item.cleaned = false
      item.ok = false
    }
    save()
    console.log(name,version,item.ok?'passed':'failed',item.failure ?? '',item.types ?? {},item.ssr ?? {})
  }
}
report.valid = report.cases.every(item=>item.ok)
save()
if (!report.valid) process.exitCode = 1
