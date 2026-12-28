// Under "pair.mjs serve" on 5221 and 5222, record and compare real frames,
// one page at a time. Retry an interrupted recording, never a pixel mismatch.
// Example: node film.mjs <report-dir> <work-dir> all --clock-idle
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { PAGES } from '../../../kit/pages.mjs'

const [out, work, scope, ...opts] = process.argv.slice(2)
assert.ok(out && work && scope)
const list=scope==='all'?PAGES.map(p=>p.slug):scope.split(',')
assert.ok(new Set(list).size===list.length && list.every(s=>/^[a-z0-9-]+$/.test(s)))
const read=p=>JSON.parse(readFileSync(p,'utf8'))
const write=(p,v)=>writeFileSync(p,JSON.stringify(v,null,2)+'\n')
const evidence=join(out,'builds.json')
const flags=opts.filter(opt=>['--clock-idle','--cpu-raster','--site-routes','--reentry','--tabs','--transitions'].includes(opt))
const ref=opts.includes('--use-b')?opts[opts.indexOf('--use-b')+1]:null
const summary={flags,list,results:{},issues:[]}
const marks=join(work,'identity.json')
mkdirSync(out,{recursive:true})
mkdirSync(work,{recursive:true})
const id={flags,builds:read(evidence)}
if(existsSync(marks))assert.deepEqual(read(marks),id,'Refuse to mix builds or clock options')
else write(marks,id)
if(ref){
  const previous=read(join(ref,'identity.json'))
  assert.deepEqual(previous.flags,id.flags)
  assert.deepEqual(previous.builds.b,id.builds.b,'Candidate identity must match')
}
async function invoke(tool,args){
  const start=new Date().toISOString()
  let tail=''
  const proc=spawn(process.execPath,[resolve('perf/kit/'+tool+'.mjs'),...args],{windowsHide:true})
  const report=chunk=>{tail=(tail+chunk.toString()).slice(-3000)}
  proc.stdout.on('data',report)
  proc.stderr.on('data',report)
  const status=await new Promise((ok,bad)=>proc.once('close',ok).once('error',bad))
  const end=new Date().toISOString()
  appendFileSync(join(out,'steps.jsonl'),JSON.stringify({tool,args,start,end,status,tail:status&&tool==='frames'?tail:undefined})+'\n')
  return status
}
for(const slug of list) {
  const name=slug+'@2x'
  const folder=join(out,slug)
  mkdirSync(folder,{recursive:true})
  const local=side=>join(work,slug,side)
  const source=side=>ref&&side[0]==='b'&&existsSync(join(ref,slug,side,name,'frames.json'))?join(ref,slug,side):local(side)
  const data={}
  async function record(side){
    const path=source(side)
    const file=join(path,name,'frames.json')
    if(!existsSync(file)){
      assert.equal(path,local(side))
      const url='http://127.0.0.1:'+(side.startsWith('a')?5221:5222)
      const args=['--url',url,'--dir',path,'--dpr','2','--pages',slug,'--wait-shaders',...flags]
      let status=await invoke('frames',args)
      if(status && !existsSync(file))status=await invoke('frames',args)
      assert.equal(status,0,slug+' '+side+' recording')
    }
    const bytes=readFileSync(file)
    const rec=JSON.parse(bytes)
    assert.ok(rec.frames?.length>0 && rec.dpr===2 && rec.page===slug)
    assert.ok(!rec.problems.length && !rec.late && rec.verification?.ok!==false,slug+' '+side+' invalid')
    data[side]=rec
    writeFileSync(join(folder,side+'.json.gz'),gzipSync(bytes))
  }
  async function compare(a,b,label,opt=[]){
    const file=join(folder,label+'.json')
    const status=await invoke('pixels',[source(a),source(b),...opt,'--details','--json',file])
    const row=read(file)
    assert.equal(row.pages.length,1)
    const p=row.pages[0]
    assert.equal(p.name,name)
    assert.ok(!p.problems.length&&!row.late)
    assert.equal(row.different>0?1:0,status,label+' comparison')
    assert.equal(row.different,row.details.length)
    assert.equal(data[a].frames.length,data[b].frames.length,slug+' length')
    return {total:p.rest.frames+p.motion.frames,bad:row.different,canvases:p.rest.canvases+p.motion.canvases,
      pixels:p.rest.pixels+p.motion.pixels,noise:row.noiseAll,max:Math.max(p.rest.most,p.motion.most),placeholder:row.placeholderFrames??0}
  }
  function retain(row) {
    // Prefer a frame present in both candidate recordings. Matching frame
    // numbers alone cannot establish that the same pixels changed.
    const details=tag=>read(join(folder,tag+'.json')).details
    const first=details(row.dual?.bad?'dual':row.content.bad&&existsSync(join(folder,'content.json'))?'content':'strict')
    const twice=new Set(row.again?details('again').map(c=>c.f):[])
    const common=first.filter(c=>twice.has(c.f))
    const [pick]=(common.length?common:first).sort((x,y)=>y.pixels-x.pixels||y.most-x.most||x.f-y.f)
    if(!pick||pick.missing||!row.content.bad)return
    const file='f'+String(pick.f).padStart(4,'0')+'.png'
    const images={}
    for(const [side,rec] of Object.entries(data)){
      const png=readFileSync(join(source(side),name,file))
      const hash=createHash('sha256').update(png).digest('hex').slice(0,32)
      assert.equal(hash,rec.frames[pick.f].png)
      const previous=Object.keys(images).find(id=>data[id].frames[pick.f].png===hash)
      images[side]=previous?images[previous]:side+'-'+file
      if(!previous)writeFileSync(join(folder,images[side]),png)
    }
    row.sample={f:pick.f,common:common.length,images}
  }
  try{
    await record('a')
    await record('b')
    const row=summary.results[slug]={}
    row.strict=await compare('a','b','strict')
    row.content=opts.includes('--empty-placeholders')&&row.strict.canvases
      ?await compare('a','b','content',['--empty-placeholders']):row.strict
    if(row.content.bad && !opts.includes('--single')){
      await record('a2')
      await record('b2')
      row.aa=await compare('a','a2','aa')
      row.bb=await compare('b','b2','bb')
      const dual=['--also',source('a2'),...(opts.includes('--empty-placeholders')?['--empty-placeholders']:[])]
      row.dual=await compare('a','b','dual',dual)
      row.again=await compare('a','b2','again',dual)
    }
    if (row.content.bad) retain(row)
    console.log(slug,row.strict.total,'strict',row.strict.bad,'content',row.content.bad,'aa/bb',row.aa?.bad,row.bb?.bad,'dual',row.dual?.bad,row.again?.bad)
  }catch(error){
    summary.issues.push({slug,reason:error.message})
    console.log('Failed',slug,error.message)
  }
  const rows=Object.values(summary.results).filter(x=>x.content)
  const sum=f=>rows.reduce((s,x)=>s+f(x),0)
  summary.totals={pages:rows.length,frames:sum(x=>x.strict.total),strict:sum(x=>x.strict.bad),content:sum(x=>x.content.bad),
    dual:sum(x=>x.dual?.bad??x.content.bad),repeat:sum(x=>x.again?.bad??x.content.bad),rerecorded:rows.filter(r=>r.aa).length}
  write(join(out,'summary.json'),summary)
}
console.log(summary.totals)
if(summary.issues.length)process.exitCode=1
