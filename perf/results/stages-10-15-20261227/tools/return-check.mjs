// Run under pair.mjs serve. Keep the first (unpaired) release check separate.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdirSync,readFileSync,writeFileSync,existsSync } from 'node:fs'
import { join } from 'node:path'
import { compare } from '../../../kit/stats.mjs'

const [dir,mode] = process.argv.slice(2)
assert.ok(dir)
mkdirSync(dir,{recursive:true})
const result={samples:[],byPage:{}}
const read=file=>JSON.parse(readFileSync(file,'utf8'))
const out=join(dir,'summary.json')
const sequence=['ab','ba','ab','ba']
for(const [round,order] of sequence.entries())for(const side of order){
  const url='http://127.0.0.1:'+(side==='a'?5221:5222)
  const file=join(dir,side+round+'.json')
  if(mode!=='--check'){
    assert.ok(!existsSync(file))
    const proc=spawn(process.execPath,['perf/kit/check-reentry.mjs',url,file],{stdio:'inherit',windowsHide:true})
    assert.equal(await new Promise((res,rej)=>proc.once('close',res).once('error',rej)),0)
  }
  const run=read(file)
  const {width,height,dpr,cpu}=run.phone
  assert.deepEqual([width,height,dpr,cpu],[393,780,2,6])
  assert.equal(run.base,url)
  for(const page of ['button','slider']){
    const {results,errors,idle}=run[page]
    assert.deepEqual(errors,[])
    assert.deepEqual(results.map(r=>r.delay),[300,2800])
    const [brief,long]=results
    assert.equal(brief.before.private.id,brief.back.private.id)
    assert.equal(brief.away.private.resets,brief.before.private.resets)
    assert.equal(long.away.private.resets,long.before.private.resets+1)
    assert.equal(long.away.private.width*long.away.private.height,0)
    for(const r of results){
      assert.ok(r.back.paints>r.away.paints)
      assert.deepEqual([r.back.private.width,r.back.private.height],[r.before.private.width,r.before.private.height])
    }
    if(page==='button'){
      assert.deepEqual(results.map(r=>String(r.value)),['true','false'])
      assert.equal(idle.hidden.buffer.width*idle.hidden.buffer.height,1)
      assert.ok(idle.before.filled>0&&idle.before.filled===idle.after.filled&&idle.before.filled===idle.hidden.filled)
    }else assert.ok(brief.value>60&&long.value<40)
    const lag=long.late ? long.away.private.resetAt-long.scheduled.time : 0
    assert.ok(Number.isFinite(long.releaseMs)&&long.releaseMs>0&&lag>=0)
    result.samples.push({round,side,page,values:results.map(r=>r.value),late:long.late,lag,
      release:long.releaseMs,notice:long.notificationMs,checked:long.elapsed})
  }
}
for(const page of ['button','slider']){
  const pick=side=>result.samples.filter(s=>s.side===side&&s.page===page)
  const series=side=>pick(side).map(({notice,release})=>({notice,release}))
  const late=side=>pick(side).filter(s=>s.late).length
  result.byPage[page]={lateA:late('a'),lateB:late('b'),comparison:compare(series('a'),series('b'))}
}
if(mode==='--check')assert.deepEqual(read(out),JSON.parse(JSON.stringify(result)))
else writeFileSync(out,JSON.stringify(result,null,2)+'\n')
console.log(JSON.stringify(result.byPage))
