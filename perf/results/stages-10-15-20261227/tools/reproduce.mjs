// Replay the two uncommitted snapshots in a *new* project-local scratch tree, never in the checkout.
// node perf/results/stages-10-15-20261227/tools/reproduce.mjs perf/out/another-checkout
import {resolve,join,relative} from 'node:path'
import {readFileSync,readdirSync,mkdirSync,existsSync,writeFileSync,realpathSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const here=resolve(import.meta.dirname,'..')
const p9=resolve(here,'../overall-vue-090-react-404-20261226')
const commit='a58f2a88d65053f55ad84aa96d101c45d6d03950'
const [target,candidate='.',last=join(here,'15/final.patch.gz'),out=join(here,'15/sources.json')]=process.argv.slice(2)
const sha=data=>createHash('sha256').update(data).digest('hex')
const tree=(folder,paths)=>{
  const items={}
  for(const f of paths){
    const path=join(folder,f)
    if(f==='src'||f==='scripts'||f==='public'){
      for(const e of readdirSync(path,{recursive:true,withFileTypes:true})){
        assert.ok(!e.isSymbolicLink(),e.name)
        if(e.isFile()){
          const p=join(e.parentPath,e.name)
          const body=readFileSync(p)
          items[relative(folder,p).replaceAll('\\','/')]=[body.length,sha(body)]
        }
      }
    }else{
      const body=readFileSync(path)
      items[f]=[body.length,sha(body)]
    }
  }
  return Object.fromEntries(Object.entries(items).sort(([a],[b])=>a===b?0:a<b?-1:1))
}
function run(file,args){
  const r=spawnSync(file,args,{encoding:'utf8',windowsHide:true})
  assert.equal(r.status,0,r.stderr)
}
const inputs=['src','public','scripts','README.md','README.en.md','index.html','LICENSE','LICENSE.upstream','package.json','package-lock.json','vite.config.ts','vite.lib.config.ts','tsconfig.json','tsconfig.lib.json']
const old=JSON.parse(readFileSync(join(p9,'artifacts.json')))
const data={commit,changes:[],checks:{}}
assert.ok(/^perf\/out\/[a-zA-Z0-9_-]+$/.test(target),'Choose a fresh directory directly under perf/out')
assert.ok(!existsSync(target),'Target exists')
mkdirSync('perf/out',{recursive:true})
assert.equal(realpathSync('perf/out').toLowerCase(),resolve('perf/out').toLowerCase())
mkdirSync(target)
const file=join(target,'clean.tar')
run('git',['-c','core.autocrlf=true','archive','--format=tar','-o',file,commit,...inputs])
const verify=(dir,stage)=>{
  const current=tree(dir,inputs)
  const prior=old[stage+'/src']
  if(prior){
    const files=Object.fromEntries(Object.entries(current).filter(([k])=>k.startsWith('src/')).map(([k,v])=>[k.slice(4),v]))
    assert.deepEqual(files,prior,stage+' src mismatch')
  }
  data.checks[stage]={files:Object.keys(current).length,bytes:Object.values(current).reduce((n,[size])=>n+size,0),sha256:sha(JSON.stringify(current))}
  console.log(stage,data.checks[stage].files,data.checks[stage].sha256)
  return current
}
function replay(name,path) {
  const bytes=readFileSync(path)
  const patch=join(target,name+'.patch')
  writeFileSync(patch,gunzipSync(bytes))
  data.changes.push({name,sha256:sha(bytes)})
  return dir=>run('git',['-c','core.autocrlf=false','apply','--whitespace=nowarn','--directory='+dir,patch])
}
const eight=replay('eight',join(p9,'eight-stages.patch.gz'))
// Phase 9 archived the runtime tree. The local bilingual docs already
// contained changes before the tenth phase and have a separate delta.
const eightDocs=replay('eight-docs',join(here,'15/eight-docs.patch.gz'))
const final=replay('final',last)
for(const stage of ['base','current','final']){
  const dir=target+'/'+stage
  mkdirSync(dir)
  run('tar',['-xf',file,'-C',dir])
  if(stage!=='base'){
    eight(dir)
    eightDocs(dir)
  }
  if(stage==='final')final(dir)
  const current=verify(dir,stage)
  if(stage==='final'){
    const expected=tree(candidate,inputs)
    const diff=[...new Set([...Object.keys(current),...Object.keys(expected)])].filter(k=>current[k]?.[1]!==expected[k]?.[1])
    assert.deepEqual(diff,[],'Candidate mismatch: '+diff.slice(0,12).join(' '))
    data.inputs=current
    data.identical=true
  }
}
const json=JSON.stringify(data,null,2)+'\n'
if(existsSync(out))assert.equal(sha(readFileSync(out)),sha(json),'Use the same inputs or choose another output file')
else writeFileSync(out,json)
