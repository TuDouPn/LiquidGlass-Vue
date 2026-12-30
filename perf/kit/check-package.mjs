// Smoke-test a local npm tarball. No publishing, tags or registry writes.
// node perf/kit/check-package.mjs . perf/out/package-check perf/out/consumer
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { build, preview } from 'vite'
import { launch, openTab, PHONE } from '../lib/cdp.mjs'

const [project = '.', out = 'perf/out/package-check', folder = 'perf/out/consumer'] = process.argv.slice(2)
const source = resolve(project)
const root = resolve(folder)
assert.ok(!existsSync(root), 'Use a new consumer directory')
mkdirSync(root, { recursive: true })
mkdirSync(out, { recursive: true })
const read = path => JSON.parse(readFileSync(path, 'utf8'))
const save = (name, value) => writeFileSync(join(out, name + '.json'), JSON.stringify(value, null, 2) + '\n')
const npm = process.env.npm_execpath || join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js')
assert.ok(existsSync(npm), 'Set npm_execpath to the npm CLI')
function run(file, args, cwd = root, strict = true) {
  const result = spawnSync(process.execPath, [file, ...args], { cwd, windowsHide: true, encoding: 'utf8', maxBuffer: 8 << 20 })
  if (result.error) throw result.error
  if (strict && result.status !== 0) throw Error(result.stderr + result.stdout)
  return result
}
const report = { node: process.version, npm: run(npm, ['--version']).stdout.trim() }
const pkg = read(join(source, 'package.json'))
const version = read('node_modules/vue/package.json').version
const pack = dry => JSON.parse(run(npm, ['pack','--json','--ignore-scripts','--pack-destination',root,...dry], source).stdout)[0]
const previewPack = pack(['--dry-run'])
const actual = pack([])
assert.deepEqual(actual.files, previewPack.files)
assert.equal(actual.name, pkg.name)
assert.equal(actual.version, pkg.version)
assert.ok(actual.files.every(({path}) => path.startsWith('dist-lib/') || /^(?:package\.json|README(?:\.en)?\.md|LICENSE(?:\.upstream)?)$/i.test(path)))
for (const path of ['LICENSE', 'LICENSE.upstream', 'dist-lib/index.d.ts', 'dist-lib/liquidglass-vue.css', 'dist-lib/liquidglass-vue.js']) {
  assert.ok(actual.files.some(f => f.path === path), path)
}
assert.ok(actual.files.some(f => /^dist-lib\/runtime-[\w-]+\.js$/.test(f.path)))
assert.equal('sha512-' + createHash('sha512').update(readFileSync(join(root, actual.filename))).digest('base64'), actual.integrity)
save('files', actual)
report.tarball = { name: actual.name, version: actual.version, bytes: actual.size, unpacked: actual.unpackedSize, count: actual.files.length, integrity: actual.integrity }
writeFileSync(join(root, 'package.json'), JSON.stringify({name:'glass-smoke', private:true, type:'module'}))
run(npm, ['install','--prefer-offline','--ignore-scripts','--no-audit','--no-fund','--no-save','./'+actual.filename,'vue@'+version])
report.installed = Object.fromEntries([pkg.name, 'vue', ...Object.keys(pkg.dependencies)].map(name => {
  const installed = read(join(root, 'node_modules', name, 'package.json')).version
  assert.equal(installed, name === 'vue' ? version : name === pkg.name ? pkg.version : pkg.dependencies[name])
  return [name, installed]
}))
const sample = `
import '@thegw/liquidglass-vue/style.css'
import { GlassButton, GlassSlider, GlassSelect, GlassSearch, getGlassEngine, type GlassView, type GlassSurface, type GlassSelectSize, type GlassSearchSize } from '@thegw/liquidglass-vue'
const surface: GlassSurface = 'hybrid'
const select: InstanceType<typeof GlassSelect>['$props'] = {label:'Which', options:[{label:'One',value:'one'}], modelValue:'one', surface}
const selectSize: GlassSelectSize = 'sm'
const searchSize: GlassSearchSize = 'lg'
const toolbarSelect: InstanceType<typeof GlassSelect>['$props'] = {options:[], placeholder:'City', size:selectSize}
const search: InstanceType<typeof GlassSearch>['$props'] = {label:'Search', size:searchSize}
// @ts-expect-error Search accepts only the three field sizes.
const wrongSize: GlassSearchSize = 'xl'
const slider: InstanceType<typeof GlassSlider>['$props'] = {label:'Slide', modelValue:7}
const click: InstanceType<typeof GlassButton>['$props'] = {surface}
const engine: ReturnType<typeof getGlassEngine> = null
const cleanup: GlassView['releaseOffscreen'] = () => {}
// @ts-expect-error A string should not type-check as a slider value.
const bad: InstanceType<typeof GlassSlider>['$props'] = {modelValue:'wrong'}
`
writeFileSync(join(root, 'types.ts'), sample)
report.types = {}
for (const mode of ['Bundler', 'NodeNext']) {
  const compilerOptions = {strict:true,target:'ES2022',module:mode === 'Bundler' ? 'ESNext' : mode,moduleResolution:mode,
    noUncheckedSideEffectImports:true,noEmit:true,skipLibCheck:false,types:[]}
  writeFileSync(join(root, 'tsconfig.json'),JSON.stringify({compilerOptions,include:['types.ts']}))
  const result = run(resolve('node_modules/typescript/bin/tsc'), ['--pretty','false'],root,false)
  const issues = (result.stdout + result.stderr).split(/\r?\n/).filter(Boolean)
  report.types[mode] = { ok: result.status === 0, count: issues.length, sample: issues.slice(0, 6) }
  save('checks', report)
}
const component = `
import { createApp, h, ref } from 'vue'
import { GlassButton, GlassSlider } from '@thegw/liquidglass-vue'
const app = { setup(){
  const value = ref(40)
  return () => h('main', {style:'max-width:280px;margin:100px auto'}, [
    h(GlassButton, {onClick:()=>value.value++}, ()=>'Click '+value.value),
    h(GlassSlider, {label:'Slider',modelValue:value.value,'onUpdate:modelValue':n=>value.value=n}),
  ])
} }
`
writeFileSync(join(root,'ssr.mjs'), component+`
import {renderToString} from 'vue/server-renderer'
const html = await renderToString(h(app))
if (!html.includes('Click 40') || !html.includes('type="range"')) throw Error(html)
console.log(html.length)
`)
report.ssr = Number(run('ssr.mjs',[]).stdout.trim())
assert.ok(report.ssr > 0)
writeFileSync(join(root, 'index.html'), '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="data:,"><div id="app"></div><script type="module" src="./client.js"></script>')
writeFileSync(join(root, 'client.js'), "import '@thegw/liquidglass-vue/style.css'\n" + component + "\ncreateApp(app).mount('#app')\n")
const config = { root, configFile:false, publicDir:false, logLevel:'error' }
await build(config)
report.assets = readdirSync(join(root,'dist/assets')).sort()
assert.ok(report.assets.some(f=>f.endsWith('.css')))
const server = await preview({...config,preview:{host:'127.0.0.1',port:0}})
let browser
try {
  browser = await launch()
  const tab = await openTab(browser,{phone:{...PHONE,dpr:2}})
  const errors = []
  tab.on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.exception?.description ?? e.exceptionDetails.text))
  tab.on('Runtime.consoleAPICalled',e=>{ if (['error','warning'].includes(e.type)) errors.push(e.args.map(a=>a.value??a.description)) })
  await tab.goto('http://127.0.0.1:'+server.httpServer.address().port+'/')
  await tab.waitFor('!!document.querySelector("button[data-glass-ready]") && document.querySelectorAll("canvas").length>=2',60000)
  const state = await tab.evaluate(`(() => {
    const button = document.querySelector('button')
    const box = button.getBoundingClientRect()
    return { x:box.x+box.width/2, y:box.y+box.height/2, height:box.height, styles:document.styleSheets.length }
  })()`)
  assert.ok(state.styles && state.height>24)
  await tab.touch('touchStart',state.x,state.y)
  await tab.touch('touchEnd')
  await tab.waitFor('document.querySelector("button").textContent.includes("Click 41") && document.querySelector("input[type=range]").value==="41"')
  report.client = { ...state, value:41, errors }
  assert.deepEqual(errors,[])
} finally {
  await browser?.close()
  await server.close()
  save('checks',report)
}
console.log(report)
assert.ok(Object.values(report.types).every(t=>t.ok),'Consumer type checks failed')
