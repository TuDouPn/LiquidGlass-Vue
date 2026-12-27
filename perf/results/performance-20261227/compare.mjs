import { readFileSync, existsSync,writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { compare } from '../../kit/stats.mjs'
const [dir,order,...names]=process.argv.slice(2)
const archive=existsSync(join(dir,'samples.json.gz')) ? JSON.parse(gunzipSync(readFileSync(join(dir,'samples.json.gz')))) : null
const results={}
for(const name of names){
  const sets=[]
  for(const side of order){
    const runs=[]
    for(let i=0;i<4;i++){
      const key=name+'-'+i+side+'.json'
      const file=join(dir,key)
      if(!archive && !existsSync(file))break
      const r=archive?archive[key]:JSON.parse(readFileSync(file))
      assert.ok(r.ok && !r.dump.hidden && r.gpu.includes('NVIDIA'), file)
      assert.equal(r.cpu,6)
      assert.equal(r.dpr,2)
      assert.deepEqual(r.extra.after.viewport,[393,780,2])
      assert.equal(r.log.length+r.errors.length,0)
      const load=r.dump.wins.find(w=>w.name==='load')
      const motion=r.dump.wins.find(w=>w.name==='motion')
      const m={...r.measures}
      m['motion.canvasMs']=(motion.ms['g2d.drawImageGL']??0)+(motion.ms['g2d.drawImage']??0)
      m['motion.canvasMP']=((motion.px['g2d.drawImageGL']??0)+(motion.px['g2d.drawImage']??0))/1e6
      m['motion.canvasCalls']=(motion.n['g2d.drawImageGL']??0)+(motion.n['g2d.drawImage']??0)
      m['motion.uploadAndMips']=m['motion.uploadMs']+m['motion.mipMs']
      if(name==='input'){
        const typed=motion.inputs.filter(e=>e.type==='input')
        assert.equal(typed.length,7)
        assert.ok(typed[0].toDraw>0 && r.extra.after.invalid===2 && r.extra.after.value==='me@a.co')
        m['typing.firstDraw']=typed[0].toDraw
        m['typing.firstFrame']=typed[0].toFrame
      }
      for(const [w,win] of [['load',load],['motion',motion]]){
        m[w+'.styles']=win.n['layout.style']??0
        m[w+'.reads']=win.n['sync.getImageData']??0
        m[w+'.resizeCount']=win.n['canvas.resize']??0
        m[w+'.copyTime']=win.ms['g2d.drawImageGL']??0
      }
      runs.push(m)
    }
    sets.push(runs)
  }
  if(!sets.every(s=>s.length===4))continue
  const c=results[name]=compare(...sets)
  console.log(name)
  for(const [k,v]of Object.entries(c)){
    if((v.verdict!=='same'||/canvasMs|typing|toFrame|eventMax|gapP|scriptSum|firstGlass|copyMs/.test(k)) && !/copyTime|resizeCount/.test(k))
      console.log(k,v.a,v.b,v.verdict)
  }
}
if(Object.keys(results).length===names.length)writeFileSync(join(dir,'summary.json'),JSON.stringify(results,null,2)+'\n')
