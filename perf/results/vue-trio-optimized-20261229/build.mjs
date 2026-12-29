// Build A (Negar), C (React) and D (released Vue) with the December 29
// fixture. Then substitute only the candidate component sources for B.
import { execFileSync as run } from 'node:child_process'
import { readFileSync,writeFileSync,cpSync,renameSync,readdirSync,existsSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const p='perf/out/trio-1229',root=p+'/cross/'
const read=file=>readFileSync(root+file,'utf8')
const node=file=>run(process.execPath,[file],{stdio:'inherit'})
const write=(file,data)=>writeFileSync(new URL(file,import.meta.url),JSON.stringify(data,null,2)+'\n')
for(const dir of ['all','last','gpu','dist-d'])assert.ok(!existsSync(root+dir),'Use a fresh output directory')
node('perf/results/vue-trio-20261229/prepare.mjs')
run('npm',['ci','--prefix',p+'/cross','--ignore-scripts','--no-audit','--no-fund','--prefer-offline'])
node(root+'build.mjs')
renameSync(root+'dist-b', root+'dist-d')
cpSync('src/components',p+'/current/src/components',{recursive:true})
writeFileSync(root+'candidate.mjs',read('build.mjs').replace("['a','b','c']","['b']"))
node(root+'candidate.mjs')
for(const f of ['bench.mjs','last.mjs','timers.mjs']){
 const source=read(f).replace('c:5233}', 'c:5233,d:5234}').replace("['abc','cba','bac','cab']","['abcd','dcba','badc','cdab']")
 assert.ok(source.includes('d:5234')&&source.includes('dcba'))
 writeFileSync(root+f,source)
}
const sizes={}
for(const side of 'abcd'){
 const dir='dist-'+side+'/'
 sizes[side]=readdirSync(root+dir+'assets').map(name=>{
  const b=readFileSync(root+dir+'assets/'+name)
  return {name,entry:read(dir+'index.html').includes(name),bytes:b.length,gzip:gzipSync(b).length}
 })
}
write('builds.json',sizes)
const sources={}
for(const f of readdirSync('src/components',{recursive:true,withFileTypes:true}).filter(f=>f.isFile())){
 const file=f.parentPath+'/'+f.name
 const b=readFileSync(file)
 assert.deepEqual(readFileSync(p+'/current/'+file),b)
 sources[file]=createHash('sha256').update(b).digest('hex')
}
write('candidate.json',sources)
