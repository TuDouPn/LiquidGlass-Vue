import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
import {runOnce,measuresOf} from '../../kit/measure.mjs'
import {pageOf} from '../../kit/pages.mjs'
import {endStateExpression} from '../../kit/outcomes.mjs'
import {compare} from '../../kit/stats.mjs'

// Count only lens programs, and only copies from their WebGL canvas.
// A first draw anywhere on the site can be its material picker.
function observe(selector) {
  const gl=WebGL2RenderingContext.prototype, c=CanvasRenderingContext2D.prototype
  const source=gl.shaderSource, draw=c.drawImage
  const lenses=new WeakSet()
  const data=window.lensData={programs:[]}
  gl.shaderSource=function(shader,text) {
    if(text.includes('uBlobShape')) {
      lenses.add(this.canvas)
      data.programs.push({at:performance.now(),parts:text.split('precision highp float;')[0].match(/#define \w+/g)??[]})
    }
    return source.call(this,shader,text)
  }
  c.drawImage=function(src,...args) {
    const result=draw.call(this,src,...args)
    if(!data.target && lenses.has(src) && this.canvas.closest(selector))data.target=performance.now()
    return result
  }
}
const targets={
  button:'.docs-primary .demo-stage',
  'slide-to-confirm':'.docs-primary [data-glass-value]',
  components:'.component-catalog'
}
const save=(name,data)=>writeFileSync(new URL('final/'+name+'.json',import.meta.url),JSON.stringify(data)+'\n')
for(const side of ['a','b'])mkdirSync(new URL('final/'+side+'/',import.meta.url),{recursive:true})
for(const id of process.argv.slice(2)){
  const page=pageOf(id), rows={a:[],b:[]}
  for(let i=0;i<4;i++)for(const side of i%2?['b','a']:['a','b']){
    const run=await runOnce({url:'http://127.0.0.1:'+(side==='a'?5221:5222),page,dpr:2,cpu:6,
      inject:['('+observe+')('+JSON.stringify(targets[id])+')'],
      extra:'({outcome:'+endStateExpression(page)+',...lensData})'})
    const metrics=measuresOf(run)
    metrics['lens.target']=run.extra.target
    metrics['lens.programs']=run.extra.programs.length
    save(side+'/'+id+'-'+i,{...run,metrics})
    console.log(id,i,side,metrics['lens.programs'],metrics['lens.target'],run.extra.outcome)
    assert.deepEqual(run.dump.viewport.inner,[393,780])
    assert.ok(run.dump.dpr===2 && !run.dump.hidden && run.extra.outcome.ok && run.extra.target>0 && run.extra.programs.length>0)
    assert.ok(run.dump.contexts.every(c=>c.state==='live') && metrics['motion.draws']>0)
    assert.deepEqual(run.errors,[])
    assert.deepEqual(run.log,[])
    rows[side].push(metrics)
  }
  save(id,compare(rows.a,rows.b))
}
