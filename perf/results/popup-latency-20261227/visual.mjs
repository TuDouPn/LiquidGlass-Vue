// Reuse the reference recording only when its production assets match.
import { readFileSync, copyFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'

const [scratch,results,id='h',port='5221']=process.argv.slice(2)
assert.ok(['h','i'].includes(id))
const read=f=>JSON.parse(readFileSync(f))
const output=join(results,id==='h'?'final-frames':'frames-i')
const first=join(results,'frames')
const reference=join(scratch,'png/a')
const second=join(scratch,'png/a2-'+id)
const candidate=join(scratch,'png',id)
mkdirSync(output,{recursive:true})
const builds=read(join(output,'builds.json'))
assert.deepEqual(builds.a,read(join(first,'builds.json')).a)
function record(url,dir,prefix,pages){
  const run=spawnSync(process.execPath,['perf/kit/frames.mjs','--url',url,'--dir',dir,'--dpr','2','--wait-shaders','--pages',pages.join(',')],{stdio:'inherit',windowsHide:true})
  assert.equal(run.status,0)
  for(const slug of pages){
    const f=join(dir,slug+'@2x','frames.json'), x=read(f)
    assert.equal(x.frames.length,read(join(first,'a-'+slug+'@2x.json')).frames.length)
    assert.ok(!x.problems.length&&!x.late&&x.verification?.ok!==false)
    copyFileSync(f,join(output,prefix+'-'+slug+'@2x.json'))
  }
}
function compare(name,a,b,...extra){
  const file=join(output,name+'.json')
  const run=spawnSync(process.execPath,['perf/kit/pixels.mjs',a,b,'--details','--json',file,...extra],{stdio:'inherit',windowsHide:true})
  const result=read(file)
  assert.equal(run.status,result.different?1:0)
  return result
}
const slugs=['select','menu']
record('http://127.0.0.1:'+(Number(port)+1),candidate,id,slugs)
const report=compare('strict',reference,candidate)
if(report.different){
  const pages=report.pages.filter(p=>p.rest.bad||p.motion.bad).map(p=>p.name.split('@')[0])
  record('http://127.0.0.1:'+port,second,'a2',pages)
  compare('baseline-repeat',reference,second)
  compare('multi',reference,candidate,'--also',second)
}
