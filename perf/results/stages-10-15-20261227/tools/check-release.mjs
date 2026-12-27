// Run via pair.mjs serve with the current dist on 5222. Standalone tests use
// the current src tree and create their own isolated production fixtures.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {mkdirSync,writeFileSync,existsSync} from 'node:fs'
import {join,resolve} from 'node:path'

const [out,...only] = process.argv.slice(2)
const url='http://127.0.0.1:5222'
assert.ok(out)
mkdirSync(out,{recursive:true})
const tests={
  glass:['check-glass'],
  controls:['check-controls'],
  tabs:['check-tabs'],
  transitions:['check-transitions'],
  visibility:['check-visibility',url,'--out',out+'/visibility.json'],
  animated:['check-visibility-components',out+'/animated.json'],
  reentry:['check-reentry',url,out+'/reentry.json'],
  textures:['offscreen',url,out+'/textures.json','--expect-release'],
  routes:['check-site-routes','--url',url],
  observers:['check-site-visibility','--url',url,'--src','src','--out',out+'/observers'],
  listeners:['check-engine-lifetime','--src','src','--out',out+'/listeners'],
  light:['check-catalog','--theme','light','--url',url,'--pages','all','--out',out+'/light'],
  dark:['check-catalog','--theme','dark','--url',url,'--pages','all','--out',out+'/dark'],
  docs:['catalog-docs/check','--url',url,'--src','src','--out',out+'/docs'],
  device:[join(import.meta.dirname,'device/check-desktop.mjs'),'--dist','dist','--inputs','touch,mouse','--out',out+'/device'],
}
const items=only.length?only:Object.keys(tests)
const summaryPath=join(out,'summary.json')
assert.ok(!existsSync(summaryPath),'Use a fresh output folder to keep the previous suite intact')
const rows=[]
for(const name of items){
  assert.ok(Object.hasOwn(tests,name),name)
  const [id,...args]=tests[name]
  const file=id.endsWith('.mjs')?id:'perf/kit/'+id+'.mjs'
  const path=join(out,name+'.log')
  assert.ok(!existsSync(path),'Use an empty directory')
  const start=new Date()
  let log=''
  const proc=spawn(process.execPath,[file,...args],{windowsHide:true})
  proc.stderr.setEncoding('utf8');proc.stdout.setEncoding('utf8')
  proc.stdout.on('data',v=>log+=v)
  proc.stderr.on('data',v=>log+=v)
  const code=await new Promise((ok,bad)=>proc.once('error',bad).once('close',ok))
  const rel=s=>s.replaceAll(resolve('.')+'\\','').replaceAll(resolve('.').replaceAll('\\','/')+'/','')
  writeFileSync(path,rel(log).replaceAll(/\x1B\[[0-9;]*m/g,'').trimEnd()+'\n')
  const row={name,cmd:[rel(file),...args],start,seconds:Math.round((Date.now()-start)/100)/10,code}
  rows.push(row)
  console.log(name,code===0?'PASS':'FAIL',row.seconds+'s')
  if(code!==0){console.log(log.slice(-400));process.exitCode=1}
  writeFileSync(summaryPath,JSON.stringify(rows,null,2)+'\n')
}
