// Split pointer event delivery from the next observed copy to the target canvas.
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { compare, median } from '../../kit/stats.mjs'

const output = {}
for (const name of ['slider', 'sliders']) {
  const rows = {c:[], b:[]}
  for(let i=0;i<4;i++) {
    let ref
    for (const side of ['c','b']) {
      const file='perf/out/dec28/cross/all/'+name+'-'+i+side+'.json'
      const {extra,ok} = JSON.parse(readFileSync(file))
      assert.ok(ok)
      const moves = extra.feedback.filter(e=>e.type==='pointermove')
      assert.equal(moves.length,24)
      assert.ok(moves.every(e=>e.at<=e.received && e.received<=e.copied))
      const values = [...new Set(extra.after.history)]
      const shape = [extra.before.main,extra.after.canvases.filter(([w,h])=>w&&h),values]
      if (!ref) ref=shape
      else assert.deepEqual(shape,ref)
      rows[side].push({
        delivery:median(moves.map(e=>e.received-e.at)),
        afterDelivery:median(moves.map(e=>e.copied-e.received)),
        total:median(moves.map(e=>e.copied-e.at)),
        copies:new Set(moves.map(e=>e.copied)).size,
      })
    }
  }
  output[name]={rows,stats:compare(rows.c,rows.b)}
}
writeFileSync(new URL('./drag.json',import.meta.url),JSON.stringify(output,null,2)+'\n')
