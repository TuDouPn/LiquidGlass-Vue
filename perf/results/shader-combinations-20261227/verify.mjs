import { readFileSync,writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { compare } from '../../kit/stats.mjs'
import { measuresOf } from '../../kit/measure.mjs'
const read=path=>JSON.parse(readFileSync(new URL(path,import.meta.url)))
const report={}
for(const id of ['button','slide-to-confirm','components']){
 const [a,b]=['a','b'].map(side=>Array.from({length:4},(_,i)=>{
   const run=read('final/'+side+'/'+id+'-'+i+'.json')
   const {dump,extra}=run
   assert.equal(run.page,id)
   assert.equal(run.cpu,6)
   assert.ok(extra.outcome.ok && extra.target>0 && extra.programs.length>0)
   assert.ok(run.errors.length===0 && run.log.length===0 && !dump.hidden && dump.dpr===2)
   assert.deepEqual(dump.viewport.inner,[393,780])
   assert.ok(dump.contexts.length && dump.contexts.every(c=>c.state==='live'))
   const metrics=measuresOf(run)
   assert.ok(metrics['motion.draws']>0)
   const combined={}
   for(const key of ['dd','gl.drawArrays','gl.texSubImage2D','gl.texImage2D','gl.linkProgram','gl.compileShader','g2d.drawImageGL']){
      combined[key]=dump.wins.filter(w=>['load','idle'].includes(w.name)).reduce((n,w)=>n+(w.n[key]||0),0)
   }
   combined.uploads=combined['gl.texImage2D']+combined['gl.texSubImage2D']
   return {metrics:{...metrics,'lens.target':extra.target,'lens.programs':extra.programs.length},combined}
 }))
 const compared=compare(a.map(r=>r.metrics),b.map(r=>r.metrics))
 assert.deepEqual(JSON.parse(JSON.stringify(compared)),read('final/'+id+'.json'))
 const combined=compare(a.map(r=>r.combined),b.map(r=>r.combined))
 console.log(id,'8 valid',Object.entries(combined).map(([k,v])=>[k,v.a,v.b,v.verdict]))
 report[id]=combined
}
writeFileSync(new URL('combined.json',import.meta.url),JSON.stringify(report,null,2)+'\n')

