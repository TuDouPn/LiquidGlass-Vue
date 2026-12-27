// Post-hoc timing proxy. A frame carries aggregate pixel counts, not a destination ID.
// Infer the full field-sized copy only when its area exactly matches, optionally
// alongside a single 274-wide button copy. Keep both sides of the timing interval.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { compare } from '../../kit/stats.mjs'
const read=f=>JSON.parse(readFileSync(new URL(f+'.json',import.meta.url)))
const data={a:[],b:[]}
for(const side of ['a','b']){
  const frames=read('frames/'+side+'-input').frames
  for(const f of frames){
    assert.ok(f.canvases[2].startsWith('628x218:'))
    assert.ok(f.canvases[3].startsWith('274x200:'))
  }
  for(let i=0;i<4;i++){
    const row=read('site-final/'+side+'/input@2x-0'+i)
    const w=row.dump.wins.find(w=>w.name==='motion')
    const start=w.inputs.find(e=>e.type==='input').ts
    const fieldArea=628*218
    function match(f){
      const n=f.n['g2d.drawImageGL'],area=f.px['g2d.drawImageGL'],button=(area-fieldArea)/274
      return n===1 && area===fieldArea || n===2 && Number.isInteger(button) && button>0 && button<=200
    }
    const lead=w.frames.find(f=>f.ts+f.gap>=start && match(f))
    const next=w.frames.find(f=>f.ts>=start && match(f))
    data[side].push({startInMs:lead.ts-start,endInMs:lead.ts+lead.gap-start,
      nextFullFrameEnd:next.ts+next.gap-start,fullFieldCopies:w.frames.filter(match).length})
  }
}
const result=compare(data.a,data.b)
writeFileSync(new URL('site-final/field-frames.json',import.meta.url),JSON.stringify({data,result},null,2)+'\n')
console.log(result)
