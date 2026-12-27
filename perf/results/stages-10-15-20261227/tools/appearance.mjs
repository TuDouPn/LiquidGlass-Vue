// Identify first-content paint recordings that precede the homepage slider.
// Do not infer time-to-display from the first compressed screenshot.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {compare} from '../../../kit/stats.mjs'
const folder=join(import.meta.dirname,'../14')
const input=process.argv.slice(2)
const labels={
  lean:['eight','route-d'],
  trace:['eight','route-d'],
  'early-visual':['route-d','early'],
  deferred:['route-d','deferred'],
  none:['route-d','no-preload'],
  css:['early','early-plus-css'],
  combined:['eight','candidate05'],
  final:['eight','final'],
}
const groups={}
for(const key of input.length?input:Object.keys(labels)){
  const source='fcp-'+key
  const read=name=>JSON.parse(readFileSync(join(folder,source,name+'.json')))
  const {rows,opts}=read('summary')
  const sides={a:[],b:[]}
  const records=[]
  const n=Number(opts.rounds)
  assert.equal(n*2,rows.length)
  for(const [i,timing] of rows.entries()){
    const {index,side,fcp,ready,errors}=timing
    assert.equal(index,Math.floor(i/2))
    assert.equal(side,'abba'[i%4])
    assert.ok(fcp>0&&ready>0&&!errors)
    const name=side+'-'+index
    const {timing:raw,data,screen}=read(name)
    assert.deepEqual(raw,timing)
    assert.deepEqual(data.viewport,[393,780,2])
    assert.ok(!data.hidden && data.glErrors.length===0)
    const row={source:source+'/'+name+'.json',side,round:index+1,fcp,ready,beforeTarget:fcp<ready}
    if(!opts.lean){
      const shot=k=>screen.frames[screen.keys[k]]
      const nearest=shot('nearFcp')
      assert.ok(nearest&&existsSync(join(folder,source,nearest.path)))
      Object.assign(row,{nearest:nearest.ms,offset:Math.round((nearest.ms-fcp)*10)/10,kind:nearest.kind,
        path:source+'/'+nearest.path,contrast:shot('firstContrast')?.ms,center:shot('firstCenter')?.ms,
        dense:shot('firstDense')?.ms,brand:timing.brand,title:timing.title,curtainGone:data.marks.curtainGone})
      if(opts.trace){
        const trace=read(name+'-trace')
        row.earlyLayers=[...new Set(trace.layers.map(p=>p.el).filter(Boolean))].slice(0,18)
      }
    }
    records.push(row)
    sides[side].push({fcp,ready})
  }
  const before=side=>records.filter(r=>r.side===side&&r.beforeTarget).length
  const group=groups[key]={builds:labels[key],rounds:n,beforeTarget:[before('a'),before('b')],records}
  if(n>=4)group.comparison=compare(sides.a,sides.b)
  console.log(key,group.beforeTarget,'of',n,'pairs',Object.values(group.comparison??{}).map(d=>[d.a,d.b,d.verdict]))
}
const file=input.length?'perf/out/night/appearance.json':join(folder,'appearance.json')
writeFileSync(file,JSON.stringify(groups,null,2)+'\n')
