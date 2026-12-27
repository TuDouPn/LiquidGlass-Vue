// Secondary diagnostic. Show what moved across the load boundary when the
// first long list is actually opened. The primary metrics remain unchanged.
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {compare} from '../../../kit/stats.mjs'

const root=join(import.meta.dirname,'../10/prime')
const groups={}
for(const page of ['select40','select80']){
  const rows=[]
  for(let round=1;round<=4;round++){
    for(const side of round%2?'ab':'ba'){
      const file=page+'-'+round+side+'.json.gz'
      const {ok,dump}=JSON.parse(gunzipSync(readFileSync(join(root,file))))
      const {longtasks,fcp}=dump.vitals
      const glass=dump.first.glass
      const loaded=dump.wins.find(w=>w.name==='load').t1
      const end=dump.wins.find(w=>w.name==='motion').t1
      assert.ok(ok && glass>0 && loaded>glass && end>loaded && fcp>0)
      const afterGlass=longtasks.filter(([t])=>t>=glass&&t<loaded)
        .map(([t,d])=>({startAfterGlassMs:t-glass,durationMs:d}))
      const blocked=(from,to)=>longtasks.filter(([t])=>t>=from&&t<to)
        .reduce((sum,[,d])=>sum+Math.max(0,d-50),0)
      rows.push({file,side,round,afterGlass,fromPaintThroughMotion:blocked(fcp,end),
        beforeLoadEnd:blocked(fcp,loaded),afterLoadEnd:blocked(loaded,end)})
    }
  }
  const series=side=>rows.filter(r=>r.side===side)
    .map(({fromPaintThroughMotion,beforeLoadEnd,afterLoadEnd})=>({fromPaintThroughMotion,beforeLoadEnd,afterLoadEnd}))
  const comparison=compare(series('a'),series('b'))
  console.log(page,comparison.fromPaintThroughMotion,rows.map(r=>r.afterGlass.map(t=>t.durationMs)))
  groups[page]={rows,comparison}
}
writeFileSync(join(root,'../prime-tasks.json'),JSON.stringify({unit:'ms',groups},null,2)+'\n')
