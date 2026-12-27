// Verify that token interning preserves the exact snippets and both theme colors.
import assert from 'node:assert/strict'
import { loadConfigFromFile,createServer } from 'vite'
const config=await loadConfigFromFile({command:'build',mode:'production'})
const plugin=config.config.plugins.find(p=>p.name==='site-component-pages')
const text=await plugin.load('\0virtual:component-highlights',{ssr:false})
const {default:snippets}=await import('data:text/javascript;base64,'+Buffer.from(text).toString('base64'))
// Keep this temporary SSR server away from the user's running Vite optimizer.
const server=await createServer({configFile:false,cacheDir:'perf/out/input-latency/highlight-cache',logLevel:'error',
  optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true,hmr:false,watch:null}})
try {
  const {highlightSnippet}=await server.ssrLoadModule('/src/site/syntax-highlight.ts')
  const {catalog}=await server.ssrLoadModule('/src/site/catalog.ts')
  const {componentImport,installCommands}=await server.ssrLoadModule('/src/site/component-snippets.ts')
  const commands=Object.values(installCommands)
  const codes=[...commands,...catalog.map(componentImport)]
  assert.equal(Object.keys(snippets).length,new Set(codes).size)
  for(const code of codes){
    const expected=await highlightSnippet(code,commands.includes(code)?'shellscript':'typescript')
    const actual=snippets[code]
    assert.equal(actual.map(t=>t.content).join(''),code)
    assert.deepEqual(actual,JSON.parse(JSON.stringify(expected.map(({content,htmlStyle})=>({content,htmlStyle})))))
  }
  console.log(catalog.length,'imports and',commands.length,'commands, exact source and theme tokens OK')
}finally{await server.close()}
