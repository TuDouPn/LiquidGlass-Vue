// Run separately because per-call GPU timer queries affect frame scheduling.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { compare } from '../../kit/stats.mjs'
import assert from 'node:assert/strict'

const root = 'perf/out/dec28/cross/'
const script = readFileSync(root+'bench.mjs','utf8')
  .replace("import {launch,sample}", "import {GPU_PROBE} from '../../../kit/gpu.mjs'\nimport {launch,sample}")
  .replace('inject:[state.toString()]', 'inject:[state.toString(),GPU_PROBE]')
  .replace('return {feedback:window.feedback', 'return {queries:window.__gpu.dump(),feedback:window.feedback')
writeFileSync(root+'timers.mjs',script)
execFileSync(process.execPath,[root+'timers.mjs','gpu','sliders'],{stdio:'inherit'})
const sides = {c:[],b:[]}
for (let i=0;i<4;i++) for(const side of ['c','b']){
  const r=JSON.parse(readFileSync(root+'gpu/sliders-'+i+side+'.json'))
  const q=r.extra.queries.ctx
  assert.ok(r.ok && q.length===1 && q[0].ext && !q[0].disjoint && !q[0].left)
  const {counts,sums}=q[0]
  assert.equal(counts['motion drawArrays'],r.measures['motion.draws'])
  const draw=sums['motion drawArrays']
  const mip=sums['motion generateMipmap']??0
  const upload=(sums['motion texImage2D']??0)+(sums['motion texSubImage2D']??0)
  const blit=sums['motion blitFramebuffer']??0
  const clear=sums['motion clear']??0
  sides[side].push({draw,mip,upload,blit,clear,three:draw+mip+upload,total:draw+mip+upload+blit+clear})
}
const comparison=compare(sides.c,sides.b)
console.log(comparison)
writeFileSync(new URL('./gpu.json',import.meta.url),JSON.stringify({sides,comparison},null,2)+'\n')
