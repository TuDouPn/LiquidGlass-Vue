// Rerun both halves of a failed pair with the original order and probe.
// Keep the unmodified first attempt. Recompute the combined report separately.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pagesOf } from '../../kit/pages.mjs'
import { runOnce, measuresOf, nameOf } from '../../kit/measure.mjs'
import { endStateExpression } from '../../kit/outcomes.mjs'
import { compare } from '../../kit/stats.mjs'

const [folder,number] = process.argv.slice(2)
const round=Number(number)
const page=pagesOf('accordion')[0]
const read=p=>JSON.parse(readFileSync(join(folder,p+'.json'),'utf8'))
const original=read('ab')
assert.ok(Number.isInteger(round) && round>=0 && round<original.rounds)
const out=join(folder,'repeat-'+round)
mkdirSync(out)
const runs={a:[],b:[]}
for(let i=0;i<original.rounds;i++) {
  for(const side of i%2 ? ['b','a'] : ['a','b']) {
    const name=nameOf(page,2,i)
    let run
    if(i===round) {
      run=await runOnce({url:original.urls[side],page,dpr:2,extra:endStateExpression(page)})
      run.measures=measuresOf(run)
      writeFileSync(join(out,side+'.json'),JSON.stringify({...run,heap:undefined}))
    } else run=read(side+'/'+name)
    assert.ok(!run.dump.hidden && run.extra.ok && run.cpu===6 && run.dpr===2)
    assert.deepEqual(run.errors,[])
    assert.deepEqual(run.log,[])
    runs[side].push(run.measures)
  }
}
const result=compare(runs.a,runs.b)
writeFileSync(join(out,'ab.json'),JSON.stringify(result,null,2)+'\n')
console.log('New pair verified, four pairs valid')
