// Inspect built ES modules and verify the integrity of route and example splits.
// Run at the repo root: node .../audit-site.mjs dist results/site.json
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { gzipSync } from 'node:zlib'
import { parseAst } from 'rollup/parseAst'
import { runInNewContext } from 'node:vm'

const [folder, output] = process.argv.slice(2)
const read = path => readFileSync(join(folder,path),'utf8')
const html = read('index.html')
const files = readdirSync(join(folder,'assets')).filter(name=>name.endsWith('.js'))
const entry = html.match(/<script type="module"[^>]*src="\.\/assets\/([^"]+)"/)?.[1]
assert.ok(files.includes(entry))
const roots = { '/':['HomeView'], '/components':['ComponentsView'], '/components/select':['DocsLayout','ComponentView'],
  '/guide':['DocsLayout','GuideView'], '/guide/changelog':['DocsLayout','ChangelogView'], '/guide/ai':['DocsLayout','AgentGuideView'],
  '/guide/introduction':['DocsLayout','IntroductionView'], '/playground':['PlaygroundView'], '/perf':['PerfView'] }
// Validate against the same checkout as the production site under test.
const siblingExamples = join(dirname(folder),'src/site/examples')
const exampleDir = process.argv[4] || (existsSync(siblingExamples) ? siblingExamples : 'src/site/examples')
const slugs = readdirSync(exampleDir).filter(n=>n.endsWith('.vue')).map(n=>n.slice(0,-4))
const modules = {}, refs = {}, issues = []
for(const name of files) {
  const js = read('assets/'+name)
  const imports = []
  const raw = []
  for(const stmt of parseAst(js).body) {
    if (stmt.source?.value?.startsWith('./')) imports.push(stmt.source.value.slice(2))
    if (stmt.type !== 'VariableDeclaration') continue
    for(const {init} of stmt.declarations) {
      const value = init?.type==='Literal' ? init.value : init?.type==='TemplateLiteral' && !init.expressions.length ? init.quasis[0].value.cooked : undefined
      if (typeof value==='string' && value.includes('<script setup') && value.includes('<template>')) raw.push(value)
    }
  }
  for(const [,slug,path] of js.matchAll(/"\.\/examples\/([^"]+?)\.vue":\(\)=>.{0,72}?import\("\.\/([^"]+\.js)"\)/g)) (refs[slug]??=[]).push(path)
  modules[name]={imports,bytes:Buffer.byteLength(js),gzip:gzipSync(js).length,raw}
}
const seenCycles = new Set()
function closure(seed) {
  const result = new Set()
  function visit(name,stack) {
    const object = modules[name]
    if(!object) return issues.push('Missing chunk '+name)
    if(stack.has(name)) seenCycles.add([...stack,name].join(' -> '))
    if(result.has(name)) return
    result.add(name)
    const next = new Set([...stack,name])
    for(const path of object.imports) visit(path,next)
  }
  for (const name of seed) visit(name,new Set())
  return [...result]
}
const sizeOf = list => ({
  requests:list.length,
  bytes:list.reduce((s,file)=>s+modules[file].bytes,0),
  gzip:list.reduce((s,file)=>s+modules[file].gzip,0),
  rawSources:list.reduce((s,file)=>s+modules[file].raw.length,0),
})
const bootstrap = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes('modulepreload'))?.[1]
const styleHints={}
function preload(pathname,hash='') {
  if (!bootstrap) return []
  const src = 'https://cdn.example.org/releases/abc/'+entry
  const links = []
  const document = {
    querySelector: () => ({src}),
    createElement: tag=>{assert.equal(tag,'link');return {}},
    head:{append(link) {
      assert.equal(link.crossOrigin,'')
      assert.ok(link.href.startsWith('https://cdn.example.org/releases/abc/'))
      const file=link.href.split('/').at(-1)
      if(file.endsWith('.css')){
        assert.equal(pathname,'/')
        assert.equal(hash,'')
        assert.equal(link.rel,'preload')
        assert.equal(link.as,'style')
        assert.ok(existsSync(join(folder,'assets',file)))
        const styles=styleHints[pathname]??=[]
        assert.ok(!styles.includes(file))
        styles.push(file)
      }else{
        assert.equal(link.rel,'modulepreload')
        links.push(file)
      }
    }},
  }
  runInNewContext(bootstrap,{document,location:{pathname,hash},URL},{timeout:500})
  return links
}
const routes={}
for(const [url,viewNames] of Object.entries(roots)) {
  const views=viewNames.map(view=>files.find(f=>f.startsWith(view+'-')))
  if(views.includes(undefined)) { issues.push('Missing independent route '+url); continue }
  const chunks=closure([entry,...views])
  const preloads=preload(url)
  if (new Set(preloads).size!==preloads.length || preloads.some(n=>!chunks.includes(n)))issues.push('Duplicate or unrelated preload '+url)
  if (bootstrap && !['/guide/ai','/guide/introduction','/playground','/perf'].includes(url) && !views.every(f=>preloads.includes(f))) issues.push('Incomplete route preload '+url)
  routes[url]={...sizeOf(chunks), chunks, preloads, styles:styleHints[url]}
  if(routes[url].rawSources) issues.push('Source on initial route '+url)
}
if(preload('/','#/components/button').length) issues.push('Preload during hash migration')
const previews=new Set(), sources=new Set()
const examples={}
for(const slug of slugs) {
  const targets=refs[slug]??[]
  if(targets.length!==2||targets.some(t=>!modules[t])){issues.push('Missing dynamic pair '+slug);continue}
  const preview=targets.find(t=>!modules[t].raw.length)
  const source=targets.find(t=>modules[t].raw.length)
  const code=readFileSync(join(exampleDir,slug+'.vue'),'utf8')
  if(!preview||!source||modules[source].raw.length!==1||modules[source].raw[0]!==code||modules[source].imports.length) {
    issues.push('Source not isolated and byte-exact '+slug);continue
  }
  const imports=closure([preview])
  if(sizeOf(imports).rawSources) issues.push('Eager source '+slug)
  sources.add(source)
  previews.add(preview)
  examples[slug]={preview,source,bytes:Buffer.byteLength(code)}
}
// ComponentDemo imports BadgeExample synchronously to render the catalog.
// Some bundles inline its script and others reuse the dynamic preview's chunk.
const catalogFile = join(exampleDir, '..', 'ComponentDemo.vue')
const hasBadge = existsSync(catalogFile) &&
  /^import BadgeExample from ['"]\.\/examples\/badge\.vue['"]/m.test(readFileSync(catalogFile,'utf8'))
for(const [url,route] of Object.entries(routes)) {
  route.staticPreviews = Object.entries(examples)
    .filter(([,pair]) => route.chunks.includes(pair.preview)).map(([slug]) => slug)
  for (const slug of route.staticPreviews) {
    if (url === '/components' && slug === 'badge' && hasBadge) continue
    issues.push('Unexpected preview in initial route '+url+': '+slug)
  }
}
if(sources.size!==slugs.length||previews.size!==slugs.length)issues.push('Dynamic pairs incomplete')
const result={ entry, files:files.length, expected:slugs.length, previews:previews.size, sources:sources.size, routes, examples, cycles:[...seenCycles], issues }
mkdirSync(dirname(output),{recursive:true})
writeFileSync(output,JSON.stringify(result,null,2)+'\n')
console.log(folder,result.files,result.previews,result.sources,result.cycles.length,'cycles',issues.length,'issues')
for(const [name,r] of Object.entries(routes))console.log(name,r.requests,r.gzip,r.rawSources,r.preloads.length)
if(issues.length||result.cycles.length){console.log(issues.slice(0,5),result.cycles.slice(0,2));process.exitCode=1}
