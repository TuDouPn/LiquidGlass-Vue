import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const scratch='perf/out/input-latency'
const files=['src/components/GlassInput.vue','src/components/upstream/input-motion.ts','src/components/upstream/GlassInputErrorPill.vue','src/components/upstream/engine.ts','src/site/CodeBlock.vue','src/site/ComponentView.vue','src/site/ExamplePanel.vue','src/site/examples/input.vue','src/site/install.ts','src/site/near-viewport.ts','src/site/component-snippets.ts','src/site/component-pages.d.ts','scripts/component-pages.ts']
files.push('src/components/upstream/GlassLayer.vue','src/components/upstream/dom-snapshot.ts')
for(const id of ['b','c','d','e','f','g']){
  let patch=''
  for(const f of files){
    const a=scratch+'/a/'+f,b=scratch+'/'+id+'/'+f
    if(!existsSync(b))continue
    if(id==='g')assert.ok(readFileSync(f).equals(readFileSync(b)),f)
    const diff=spawnSync('git',['diff','--no-index','--',existsSync(a)?a:'/dev/null',b],{encoding:'utf8'})
    assert.ok([0,1].includes(diff.status),diff.stderr)
    patch+=diff.stdout.replaceAll('a/'+scratch+'/a/','a/').replaceAll('b/'+scratch+'/'+id+'/','b/').replaceAll('a/'+scratch+'/'+id+'/','a/')
  }
  writeFileSync(new URL((id==='f'?'f-frames':id)+'/changes.patch',import.meta.url),patch)
}
const dev=spawnSync('git',['diff','--no-index','--',scratch+'/a/vite.config.ts','vite.config.ts'],{encoding:'utf8'})
assert.equal(dev.status,1)
writeFileSync(new URL('development.patch',import.meta.url),dev.stdout.replaceAll('a/'+scratch+'/a/','a/'))
