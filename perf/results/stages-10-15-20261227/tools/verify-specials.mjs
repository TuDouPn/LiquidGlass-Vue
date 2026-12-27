// Recompute first-paint, independent tabs and transition timings, preserving their separate time origins.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {compare} from '../../../kit/stats.mjs'
const dir=join(import.meta.dirname,'../15')
const read=f=>JSON.parse(readFileSync(join(dir,f+'.json'),'utf8'))
const norm=x=>JSON.parse(JSON.stringify(x))
const list=[],diffs=[]
const plan={
  first:['button','select','select40','select80'],
  segmented:['tabs','tab-bar','tabs-hybrid','tab-bar-hybrid','tabs-frosted'],
  effects:['wave','band','gather','warm']
}
const group=process.argv.slice(2)
let samples=0
for(const [kind,cases] of Object.entries(plan)){
  if(group.length&&!group.includes(kind))continue
  for(const scene of cases){
    const base=kind+'/'+scene
    const first=kind==='first'
    const doc=first?null:read(base)
    const rows=first?[]:doc.rows
    const a=[],b=[]
    for(let k=0;k<4;k++)for(const side of k%2?'ba':'ab'){
      const data=first?read(base+'-'+k+side):rows[a.length+b.length]
      assert.equal(data.side,side)
      assert.deepEqual(data.viewport,[393,780,2])
      assert.deepEqual(data.log,[])
      if(first){
        assert.equal(data.page,scene)
        const button=scene==='button'
        assert.ok(data.painted&&data.gl.length&&data.gl.every(x=>x===0))
        assert.deepEqual(data.actions,[button?'clicked':'2'])
        if(!button)assert.equal(data.options,Number(scene.slice(6))||8)
        const m={trigger:data.trigger,longest:data.longest||0}
        for(const f of button?['click']:['dom','visible','unlock','panel'])m[f]=data[f]-data.down
        assert.deepEqual(m,data.metrics)
        assert.ok(Object.values(m).every(n=>Number.isFinite(n)&&n>=0))
      }else{
        assert.equal(data.round,k)
        assert.deepEqual(data.errors,[])
        if(kind==='segmented'){
          const m=data.metrics
          assert.equal(data.id,scene)
          assert.equal(data.path,'/components/'+scene)
          assert.deepEqual(data.verification,{ok:true,value:'year',changes:['month','day','year'],year:true,settled:true})
          assert.ok(m.copies>0&&m.draws>0)
          assert.equal(m.uploads,m.back+m.front+m.reflection+m.other)
          assert.ok(Math.abs(m.uploadMP-m.backMP-m.frontMP-m.reflectionMP-m.otherMP)<0.002)
        }else{
          assert.equal(data.id,scene)
          for(const call of [data.first,data.repeat]){
            assert.equal(call.api,scene==='band'?'webgl':'webgl2')
            assert.equal(call.changes,scene==='gather'?0:1)
            assert.ok(call.draws>1&&call.animation>0)
            assert.ok([call.sync,call.toDraw,call.animation,call.total].every(x=>Number.isFinite(x)&&x>=0))
            assert.ok(Math.abs(call.total-call.toDraw-call.animation)<0.001)
          }
        }
      }
      ;(side==='a'?a:b).push(data)
      samples++
    }
    if(!first)assert.equal(rows.length,8)
    const phases=kind==='effects'?['warmup','first','repeat']:['metrics']
    for(const phase of phases){
      const series=rows=>rows.map(row=>row[phase])
      const result=compare(series(a),series(b))
      const expected=first?read(base+'-comparison'):kind==='effects'?doc.comparison[phase]:doc.comparison
      assert.deepEqual(norm(result),expected,base+' '+phase)
      for(const [key,stat] of Object.entries(result)){
        diffs.push({kind,scene,phase,key,...stat})
        list.push([kind,scene,phase,key,...series(a).map(s=>s[key]),...series(b).map(s=>s[key]),stat.a,stat.b,stat.verdict].join(','))
      }
    }
  }
}
assert.ok(list.length)
const out={samples,metrics:diffs.length,incomplete:diffs.filter(d=>d.n!==4),changes:diffs.filter(d=>d.verdict!=='same'&&d.n===4)}
console.log('Independent samples',samples,'metrics',diffs.length,'incomplete',out.incomplete.length)
if(!group.length){
  assert.equal(samples,104)
  writeFileSync(join(dir,'specials.json'),JSON.stringify(out,null,2)+'\n')
  writeFileSync(join(dir,'specials.csv'),['group,scene,phase,metric,a1,a2,a3,a4,b1,b2,b3,b4,aMedian,bMedian,verdict',...list].join('\n')+'\n')
}
