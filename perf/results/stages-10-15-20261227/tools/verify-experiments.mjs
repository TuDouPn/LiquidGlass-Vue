// Recompute the paired verdicts from isolated trial data. Run from the repo root.
// node .../verify-experiments.mjs [--out <folder>] 11/snapshot2 11/press ...
import assert from 'node:assert/strict'
import {mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {compare} from '../../../kit/stats.mjs'
import {measuresOf} from '../../../kit/measure.mjs'

const root = join(import.meta.dirname, '..')
const args = process.argv.slice(2)
const out = args[0] === '--out' ? args.splice(0,2)[1] : join(root,'validation')
const clean = v => JSON.parse(JSON.stringify(v))
const log = [], changes = [], raw = [], size = [393,780,2]
function gpu(ctx) {
  assert.ok(ctx.length)
  for (const x of ctx) assert.ok(x.ext && x.left === 0 && x.disjoint === 0)
}
function controls(x) {
  assert.deepEqual(x.viewport,size)
  assert.ok(x.visible)
  if(x.timers) gpu(x.timers.ctx)
  const count = x.id.match(/^(?:switch|checkbox)-(\d+)-(one|all)$/)
  if(count) {
    assert.equal(x.checked,count[2]==='one' ? 1 : +count[1])
    assert.deepEqual(x.changes,[true])
  } else if(x.id==='radio') {
    assert.equal(x.checked,1)
    assert.deepEqual(x.changes,['one','three'])
  } else if(x.id==='switch'||x.id==='checkbox') {
    assert.equal(x.checked,0)
    assert.deepEqual(x.changes,[true,false])
  } else if(x.id.split('-')[0]==='slider') {
    assert.ok(x.changes.at(-1)>70)
    if(x.values)assert.deepEqual(x.values,Array.from({length:Number(x.id.split('-')[1])||1},(_,i)=>!i||x.id.endsWith('-all')?x.changes.at(-1):42))
  }
  else throw Error('Unknown control '+x.id)
}
for(const dir of args) {
  const files = readdirSync(join(root,dir))
  function read(name) {
    const data=readFileSync(join(root,dir,name))
    return JSON.parse(name.endsWith('.gz')?gunzipSync(data):data)
  }
  const groups=files.filter(s=>/^[a-zA-Z0-9-]+\.json$/.test(s)&&!/^([ab]-?\d+|builds|.*-\d+[ab]|.*-discarded-\d+)\.json$/.test(s))
  assert.ok(groups.length,dir)
  for(const file of groups) {
    const scene=file.slice(0,-5)
    const doc=read(file)
    const type = doc.runs ? 'list' : doc.rows ? 'controls' : doc.samples ? 'backdrop' : doc.mode ? 'card' : scene==='summary' ? 'drag' : ''
    assert.ok(type,dir+'/'+file)
    const n=type==='card'?doc.rounds:4
    assert.ok(n===4 || n===1 && ['visual','visual-fixed'].includes(doc.mode),dir+'/'+file)
    if(doc.rows) assert.equal(doc.rows.length,2*n)
    const frames={}, sets={a:[],b:[]}
    for(let i=0;i<n;i++)for(const side of i%2?'ba':'ab'){
      const idx=2*i+(i%2?'ba':'ab').indexOf(side)
      let row
      if(type==='card'){
        row=read(scene+'-'+i+side+'.json')
        assert.equal(row.mode,doc.mode)
        assert.equal(row.name,scene)
        assert.equal(row.side,side)
        assert.deepEqual(row.row.size,size)
        assert.deepEqual(row.row.clicks,[0])
        assert.deepEqual(row.gl,[0])
        assert.ok(/NVIDIA/.test(row.info) && row.pixels.length===(scene==='pair'?2:1))
        assert.ok(row.metrics.copies>20 && row.metrics.draws>=row.metrics.copies)
        if(row.row.gpu)gpu(row.row.gpu.ctx)
        if(n===1)frames[side]=row.row.frames
      }else if(type==='controls'){
        row=doc.rows[idx]
        assert.equal(row.id,scene.replace(/^gpu-/,''))
        assert.equal(row.side,side)
        assert.equal(row.round,i)
        controls(row)
      }else if(type==='backdrop'){
        row=read(side+'-'+(i+1)+'.json')
        assert.equal(row.id,side)
        assert.equal(row.round,i+1)
        assert.ok(row.cpu===6&&row.valid&&row.verification.checks.every(c=>c.ok))
        assert.deepEqual(row.metrics,doc.samples[side][i].metrics)
      }else if(type==='list'){
        row=read(scene+'-'+(i+1)+side+'.json.gz')
        assert.equal(row.page,scene)
        assert.ok(row.ok&&!row.dump.hidden&&row.dump.contexts.every(c=>c.state!=='lost'))
        assert.equal(row.side,side)
        assert.equal(row.round,i+1)
        assert.deepEqual(row.measures,clean(measuresOf(row)))
        assert.deepEqual(row.measures,doc.runs[side][i])
      }else{
        row=read(side+i+'.json')
        assert.ok(row.connected&&row.initial===40&&row.value===83&&row.cpu===6&&row.dpr===2)
        const moves=row.events.filter(e=>e.type==='pointermove')
        assert.ok(moves.length>0&&moves.every(e=>e.submitted>=e.received&&e.received>=e.stamp-1))
      }
      assert.deepEqual(row.errors,[])
      assert.deepEqual(row.log??[],[])
      const metrics=row.metrics??row.measures
      sets[side].push(metrics)
      for(const [measure,value] of Object.entries(metrics)) raw.push({dir,scene,round:i+1,side,measure,value})
    }
    const judgment=compare(sets.a,sets.b)
    assert.deepEqual(clean(judgment),doc.comparison??doc,dir+'/'+file)
    let compared=0
    if(n===1) {
      assert.ok(frames.a.length>0)
      assert.deepEqual(frames.a,frames.b)
      assert.deepEqual(doc.diffs,[])
      compared=frames.a.length
    }else{
      for(const [measure,stat] of Object.entries(judgment)) changes.push({dir,scene,measure,...stat})
    }
    log.push({dir,scene,kind:doc.mode??type,samples:n===4?2*n:0,compared})
  }
}
assert.ok(log.length)
const summary={groups:log.length,samples:log.reduce((n,g)=>n+g.samples,0),hashFrames:log.reduce((n,g)=>n+g.compared,0),
  incompletePairs:changes.filter(g=>g.n!==4).length,metrics:changes.length}
mkdirSync(out,{recursive:true})
writeFileSync(join(out,'isolated.json'),JSON.stringify({summary,log},null,2)+'\n')
for(const [path,entries] of [['rounds.csv',raw],['verdicts.csv',changes]]){
  if(!entries.length)continue
  const fields=Object.keys(entries[0])
  const lines=[fields.join(','),...entries.map(r=>fields.map(k=>r[k]).join(','))]
  writeFileSync(join(out,path),lines.join('\n')+'\n')
}
console.log(summary)
