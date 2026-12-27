// Match all recorded site fixture manifests to one set of archived inputs.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,readdirSync,existsSync} from 'node:fs'
import {join,relative,resolve} from 'node:path'
import {createHash} from 'node:crypto'
const root=resolve(import.meta.dirname,'..')
const read=f=>JSON.parse(readFileSync(join(root,f+'.json'),'utf8').replace(/^\uFEFF/,''))
const sha=b=>createHash('sha256').update(b).digest('hex')
function manifest(dir){
  const files={}
  for(const file of readdirSync(dir,{recursive:true,withFileTypes:true})){
    if(!file.isFile())continue
    const absolute=join(file.parentPath,file.name)
    const key=relative(dir,absolute).replaceAll('\\','/')
    const bytes=readFileSync(absolute)
    files[key]=[bytes.length,sha(bytes)]
  }
  return files
}
const old=read('../overall-vue-090-react-404-20261226/artifacts')
const targets=read('15/sources')
const dir=join(root,'15')
const current=join(dir,'artifacts.json')
const draft=process.argv.includes('--capture')
const write=(file,obj)=>writeFileSync(file,JSON.stringify(obj,null,2)+'\n')
const entry=items=>Object.fromEntries(Object.entries(items).filter(([f])=>f==='index.html'||f.startsWith('assets/')))
if(draft||process.argv.includes('--live')){
  for(const [key,[size,hash]] of Object.entries(targets.inputs)){
    const data=readFileSync(key)
    assert.equal(data.length,size,key)
    assert.equal(sha(data),hash,key)
  }
  const live={dist:manifest('dist'),library:manifest('dist-lib'),budget:sha(readFileSync('perf/budget.json')),
    publishedReport:sha(readFileSync('src/site/perf-report.ts')),sources:targets.checks.final.sha256}
  assert.ok(Object.keys(live.dist).length>150&&Object.keys(live.library).length>70)
  assert.equal(live.publishedReport,old['current/src']['site/perf-report.ts'][1])
  if(!existsSync(current)&&draft)write(current,live)
  else assert.deepEqual(live,read('15/artifacts'),'Build or inputs changed')
  console.log('Verified source files',Object.keys(targets.inputs).length,'site',Object.keys(live.dist).length,'library',Object.keys(live.library).length)
}
if(!draft){
  const recorded=read('15/artifacts')
  const site=entry(recorded.dist)
  const totals=[]
  function same(id,a,b){
    const builds=read(id+'/builds')
    const check=(name,x,y)=>{
      assert.ok(Object.keys(x).length)
      assert.deepEqual(x,y,id+' '+name+' file hash mismatch')
      return Object.keys(x).length
    }
    const countA=check('a',builds.a,a)
    const countB=check('b',builds.b,b)
    totals.push({id,countA,countB})
  }
  for(const id of ['15/base','15/original','15/checks'])same(id,entry(old['base/dist']),site)
  for(const id of ['15/previous','15/previous-extra','15/visual','15/extra','15/reentry','15/routes','14/local','14/slow','10/drag-final']){
    same(id,entry(old['current/dist']),site)
  }
  for(const [test,film,ref] of [['segmented','tabs','tabs/b'],['effects','transitions','transitions/b']]){
    const control=read('15/'+test+'/builds')
    same('15/'+test,entry(old[ref]),control.b)
    same('15/'+film,entry(old[ref]),control.b)
  }
  same('15/first',entry(old['first/b']),read('15/first/builds').b)
  for(const scenario of ['base','previous','previous-extra'])assert.equal(read('15/'+scenario+'/budget').sha256,recorded.budget)
  const output=join(dir,'provenance.json')
  const data={historical:targets.commit,workingSource:targets.checks.final.sha256,siteFiles:Object.keys(site).length,checks:totals}
  if(existsSync(output))assert.deepEqual(read('15/provenance'),data)
  else write(output,data)
  console.log('Verified manifest pairs',totals.length)
}
