// Run after timing. Both sides advance with the same virtual clock.
import { spawn } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const [a,b,out,png]=process.argv.slice(2)
const start=(...args)=>spawn(process.execPath,args,{stdio:'inherit',windowsHide:true})
const done=child=>new Promise((resolve,reject)=>child.once('error',reject).once('close',resolve))
const urls=['http://127.0.0.1:5261','http://127.0.0.1:5262']
const servers=[a,b].map((dir,i)=>start('perf/lib/serve.mjs',dir,String(5261+i),'--gzip'))
const pages=['input','tabs','carousel']
mkdirSync(out,{recursive:true})
try{
  await new Promise(ok=>setTimeout(ok,1800))
  for(let i=0;i<2;i++){
    assert.equal(servers[i].exitCode,null)
    const html=await (await fetch(urls[i])).text()
    assert.equal(html,readFileSync(join([a,b][i],'index.html'),'utf8'))
  }
  for (const [i,url] of urls.entries()) {
    for (const name of pages) {
      const record=()=>done(start('perf/kit/frames.mjs','--url',url,'--dir',join(png,'ab'[i]),'--dpr','2','--wait-shaders','--clock-idle','--pages',name))
      const status=await record()
      if(status!==0) assert.equal(await record(),0,name)
    }
  }
  for(const name of pages)for(const side of ['a','b']){
    const f=join(png,side,name+'@2x','frames.json')
    const x=JSON.parse(readFileSync(f))
    assert.ok(!x.late && !x.problems.length && x.startPath===x.targetPath && x.frames.length>3)
    copyFileSync(f,join(out,side+'-'+name+'.json'))
  }
  const path=join(out,'strict.json')
  const status=await done(start('perf/kit/pixels.mjs',join(png,'a'),join(png,'b'),'--details','--json',path))
  assert.equal(status,JSON.parse(readFileSync(path)).different?1:0)
}finally{for(const s of servers)s.kill()}
