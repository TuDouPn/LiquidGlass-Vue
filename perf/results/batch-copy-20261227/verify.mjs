import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { compare } from '../../kit/stats.mjs'
const read=path=>JSON.parse(readFileSync(new URL(path,import.meta.url)))
const names=['checkbox-8-all','slider-8-all','switch-8-all','checkbox-8-one','checkbox-1-one']
for (const id of names) {
 const {comparison,rows}=read('ab/'+id+'.json')
 assert.deepEqual(rows.map(x=>x.side+x.round),['a0','b0','b1','a1','a2','b2','b3','a3'])
 for(const r of rows){
   assert.ok(r.visible && !r.errors.length && !r.log.length && r.metrics.toFrame>0 && r.metrics.toDraw>0)
   assert.deepEqual(r.viewport,[393,780,2])
   assert.equal(r.intervals.copies.reduce((sum,entry)=>sum+entry[2],0),r.metrics.copies)
   if(id.startsWith('slider'))assert.ok(r.values.length===8 && r.values.every(v=>v===r.values[0] && v>70))
   else assert.equal(r.checked,id.endsWith('all')?8:1)
 }
 const side=s=>rows.filter(r=>r.side===s).map(r=>r.metrics)
 assert.deepEqual(JSON.parse(JSON.stringify(compare(side('a'),side('b')))),comparison)
 console.log(id, '8 samples valid')
}
assert.deepEqual(read('frames/builds.json'),read('ab/builds.json'))
for (const name of ['checkbox','switch','slider']) {
 for(const side of ['a','b']){
  const record=read('frames/'+side+'-'+name+'@2x.json')
  assert.ok(record.patched['/components/'] && !record.late && !record.problems.length)
  assert.ok(record.frames.every(f=>f.canvases.length===8))
  for(let i=0;i<8;i++)assert.ok(new Set(record.frames.map(f=>f.canvases[i])).size>1,name+' '+i)
  console.log(side,name,record.frames.length,'frames with 8 animated canvases')
 }
}

