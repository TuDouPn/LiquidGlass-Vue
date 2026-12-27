// Only the three time query classes instrumented by perf/kit/controls.mjs.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {compare} from '../../../kit/stats.mjs'

const dir=join(import.meta.dirname,'../12')
const groups={}
for(const folder of readdirSync(dir).filter(f=>/^gpu-/.test(f)).sort()){
  for(const file of readdirSync(join(dir,folder)).filter(f=>/^gpu-.*\.json$/.test(f)).sort()){
    const {rows}=JSON.parse(readFileSync(join(dir,folder,file)))
    for(const row of rows){
      assert.ok(row.visible&&row.timers.ctx.length&&row.timers.ctx.every(c=>c.ext&&!c.disjoint&&!c.left))
      assert.ok(row.errors.length===0)
    }
    const series=side=>rows.filter(r=>r.side===side).map((r,n)=>{
      assert.equal(r.round,n)
      const {gpuDrawMs,gpuMipMs,gpuUploadMs}=r.metrics
      for(const value of [gpuDrawMs,gpuMipMs,gpuUploadMs])assert.ok(Number.isFinite(value)&&value>=0)
      return {gpuDrawMs,gpuMipMs,gpuUploadMs,totalMs:gpuDrawMs+gpuMipMs+gpuUploadMs}
    })
    const a=series('a'),b=series('b')
    assert.equal(a.length,4)
    assert.equal(b.length,4)
    const comparison=compare(a,b)
    const key=folder+'/'+file
    const {totalMs:t}=comparison
    console.log(key,t.a,'->',t.b,t.verdict)
    groups[key]={a,b,comparison}
  }
}
assert.ok(Object.keys(groups).length)
writeFileSync(join(dir,'timed-operations.json'),JSON.stringify({unit:'ms',groups},null,2)+'\n')
