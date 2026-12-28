// Build both Vue snapshots and the pinned React fixture with the same source paths.
import { readFileSync, writeFileSync, cpSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
const out = 'perf/out/slider28'
const cross = out + '/cross'
const prior = 'perf/results/vue-407-20261228/prepare.mjs'
mkdirSync(out + '/current',{recursive:true})
cpSync('src',out+'/current/src',{recursive:true})
writeFileSync(out+'/prepare.mjs',readFileSync(prior,'utf8').replaceAll('perf/out/dec28',out))
execFileSync(process.execPath,[out+'/prepare.mjs'])
const edit = (file, from, to) => {
  const path = cross+'/'+file
  const source = readFileSync(path,'utf8')
  assert.ok(source.includes(from))
  writeFileSync(path,source.replace(from,to))
}
edit('page.css','@source "../current/src/components";','@source "../base/src/components";\n@source "../current/src/components";')
edit('build.mjs',"['c','b']","['a','b','c']")
edit('bench.mjs','{b:5232,c:5233}', '{a:5231,b:5232,c:5233}')
edit('bench.mjs',"i%2?'bc':'cb'", "['abc','cba','bac','cab'][i]")
execFileSync('npm',['ci','--prefix',cross,'--ignore-scripts','--no-audit','--no-fund'])
execFileSync(process.execPath,[cross+'/build.mjs'],{stdio:'inherit'})
const timings=readFileSync(cross+'/bench.mjs','utf8')
  .replace("import {launch,sample}", "import {GPU_PROBE} from '../../../kit/gpu.mjs'\nimport {launch,sample}")
  .replace('inject:[state.toString()]', 'inject:[state.toString(),GPU_PROBE]')
  .replace('return {feedback:window.feedback', 'return {queries:window.__gpu.dump(),feedback:window.feedback')
writeFileSync(cross+'/timers.mjs',timings)
