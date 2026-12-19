// Summarise whole sessions, not individual frame samples, as independent runs.
import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { median, compare, round } from '../../../perf/kit/stats.mjs'

const load = path => readFileSync(path,'utf8').trim().split(/\r?\n/).map(row=>JSON.parse(row))
const [, , path, followUpPath, tabsPath] = process.argv
assert(path,'Expected the paired JSONL file')
const sessions = load(path)
const followUp = followUpPath ? load(followUpPath) : []
const extra = tabsPath ? load(tabsPath) : []
const groups = ['Tabs','Carousel','Checkbox','ButtonGroup','Scroll','Slider','Switch']
const count = [9,2,1,1,2,1,1]
if (sessions.some(r=>r.name==='SwipeOpen')) {
  groups.push('SwipeOpen','SwipeClose')
  count.push(2,2)
}
const results = {}
for (const [idx,name] of groups.entries()) {
  const version = (app) => {
    const source = app==='A' ? sessions : name==='Tabs' && extra.length ? extra : followUp.length ? followUp : sessions
    const rows = source.filter(r=>r.name===name && r.app===app)
    assert.equal(rows.length,4*count[idx])
    return [1,2,3,4].map(n=>{
      const group = rows.filter(row=>row.num===n)
      assert.equal(group.length,count[idx])
      for (const {ok,p} of group) {
        assert(ok && p.hz===120 && p.ms===800 && p.frames.length>=2 && p.clockSpan<=60)
        assert(p.frames.every((f,i,frames)=>f>=0 && f<p.ms && (!i || f>frames[i-1])))
        const gaps = p.frames.slice(1).map((v,i)=>v-p.frames[i])
        assert.equal(round(Math.max(...gaps)),p.gap)
      }
      const mid = key=>median(group.map(row=>row.p[key]))
      return {gap:mid('gap'),p95:mid('p95'),worst:Math.max(...group.map(r=>r.p.gap)),
        frames:median(group.map(r=>r.p.frames.length)),over50:group.reduce((s,r)=>s+r.p.over50,0)}
    })
  }
  const a=version('A'), b=version('B')
  const {frames,...timing}=compare(a,b)
  results[name]={a,b,timing,frames:{a:frames.a,b:frames.b}}
}
const memory = ['A','B'].map(app=>(app==='B' && followUp.length ? followUp : sessions)
  .filter(row=>row.app===app && row.name==='Memory').map(row=>row.after))
assert(memory.every(rows=>rows.length===4))
results.memory={a:memory[0],b:memory[1],timing:compare(...memory)}
console.log(JSON.stringify(results,null,2))
