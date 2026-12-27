// Test two independent production directories. Run from the repository root.
// Ports are loopback-only. Jobs are synchronous with respect to each other.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync,existsSync,mkdirSync,readFileSync,writeFileSync,readdirSync } from 'node:fs'
import { basename,join,resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
const kit = id => resolve('perf/kit/'+id+'.mjs')
const tool = id => join(import.meta.dirname,id+'.mjs')
const siteFiles=['index.html','package.json','package-lock.json','vite.config.ts','vite.lib.config.ts','tsconfig.json','tsconfig.lib.json','LICENSE.upstream','scripts','public','README.md','README.en.md']
const hash = data => createHash('sha256').update(data).digest('hex')
const output = (path, data) => writeFileSync(path, JSON.stringify(data,null,2)+'\n')
const urls=['http://127.0.0.1:5221','http://127.0.0.1:5222']
const ab=['--a',urls[0],'--b',urls[1],'--dpr','2','--rounds','4']
const [job,a,b,out,...args] = process.argv.slice(2)
function copy(from,to,file) {
  const src = join(from,file)
  const dest = join(to,file)
  cpSync(src,dest,{recursive:true})
}
async function launch(file,params,cwd=process.cwd(),allowDifference=false) {
  console.log(new Date().toISOString(),basename(file),...params)
  const child=spawn(process.execPath,[file,...params],{stdio:'inherit',windowsHide:true,cwd})
  const code=await new Promise((ok,fail)=>child.once('error',fail).once('close',ok))
  if(allowDifference && code===1 && existsSync(params.at(-1)) && JSON.parse(readFileSync(params.at(-1))).different>0) return
  assert.equal(code,0,file+' failed')
}
function artifact(dir) {
  const flat={}
  for(const f of ['index.html', ...readdirSync(join(dir,'assets')).map(n=>'assets/'+n)]){
    const bytes=readFileSync(join(dir,f))
    flat[f]=[bytes.length,hash(bytes)]
  }
  return flat
}
if (job==='snapshot') {
  assert.ok(!existsSync(b),'Choose a new snapshot')
  mkdirSync(b,{recursive:true})
  for(const f of ['src',...siteFiles]) copy(a,b,f)
} else if(job==='build'){
  // a is a complete snapshot. Only use a scratch folder for output.
  const target=resolve(b)
  assert.ok(!existsSync(join(target,'index.html')),'Output already contains a build')
  if(out==='site'){
    for(const f of siteFiles)if(!existsSync(join(a,f)))copy('perf/out/p9/current',a,f)
    await launch(resolve('node_modules/vite/bin/vite.js'),['build','--outDir',target],resolve(a))
    assert.equal(target,resolve(a,'dist'),'Site builds use <snapshot>/dist')
    await launch(resolve(a,'scripts/verify-static-build.mjs'),[],resolve(a))
  }else if(out==='frost'){
    const { build }=await import('vite')
    const { default: vue }=await import('@vitejs/plugin-vue')
    const { default: tailwind }=await import('@tailwindcss/vite')
    copy('.',a,'perf/fixtures/frost')
    await build({root:resolve(a,'perf/fixtures/frost'),configFile:false,publicDir:false,
      plugins:[vue(),tailwind()],build:{outDir:target,emptyOutDir:false}})
  }else if(out==='cross'){
    const { build }=await import('vite')
    const { default: vue }=await import('@vitejs/plugin-vue')
    const { default: tailwind }=await import('@tailwindcss/vite')
    const root = resolve('perf/out/p9/cross')
    await build({root,configFile:false,resolve:{alias:{'@glass':resolve(a,'src/components').replaceAll('\\','/')}},publicDir:false,
      plugins:[{name:'vue-only',transformIndexHtml:{order:'pre',handler:html=>html.replace('/a.tsx','/b.js')}},vue(),tailwind()],
      build:{outDir:target,emptyOutDir:false}})
  }else{
    assert.ok(['first-glass','tabs','controls','transitions'].includes(out))
    copy('.',a,'perf/fixtures/'+out)
    await launch(kit(out),['build',target],resolve(a))
  }
  output(target+'.hash.json',artifact(target))
}else if(job==='serve'||job==='frames'||job==='ab'||job==='site'||job==='drag'||job==='select'){
  const servers=[]
  try{
    mkdirSync(out,{recursive:true})
    for(const [i,dir] of [a,b].entries()){
      const proc=spawn(process.execPath,['perf/lib/serve.mjs',resolve(dir),String(5221+i),'--gzip'],{stdio:'inherit',windowsHide:true})
      servers.push(proc)
      await sleep(850)
      assert.equal(proc.exitCode,null)
      const entry=await fetch(urls[i])
      assert.equal(hash(await entry.bytes()),hash(readFileSync(join(dir,'index.html'))))
    }
    const manifest=join(out,'builds.json')
    const builds={a:artifact(a),b:artifact(b)}
    if(existsSync(manifest))assert.deepEqual(JSON.parse(readFileSync(manifest)),builds,'Results must belong to the same builds')
    else output(manifest,builds)
    if(job==='frames'){
      const [scratch,...flags]=args
      for(const [i,s] of ['a','b'].entries()){
        const dir=join(scratch,s)
        await launch(kit('frames'),['--url',urls[i],'--dir',dir,'--dpr','2','--wait-shaders',...flags])
        for(const name of readdirSync(dir)){
          const f=join(dir,name,'frames.json')
          if(!existsSync(f))continue
          const x=JSON.parse(readFileSync(f))
          assert.ok(!x.problems.length && !x.late && x.verification?.ok!==false,name)
          cpSync(f,join(out,s+'-'+name+'.json'))
        }
      }
      await launch(kit('pixels'),[join(scratch,'a'),join(scratch,'b'),'--json',join(out,'strict.json')],process.cwd(),true)
    }else if(job==='ab') await launch(kit('ab'),[...ab,'--out',out,'--pages',...args])
    else if(job==='site') await launch(kit('site-routes'),[...ab,'--out',out,'--pages',...args])
    else if(job==='drag') await launch(kit('slider-latency'),[...urls,out,'4'])
    else if(job==='select') await launch(tool('select'),[out,...args])
    else await launch(resolve(args[0]),args.slice(1))
  }finally{
    for(const server of servers)server.kill()
  }
}else if(job==='controls'||job==='gpu'||job==='first-glass'||job==='tabs'||job==='transitions'){
  const id=job==='gpu'?'controls':job
  const name=id==='first-glass'?'first':id
  const source=readFileSync(kit(id),'utf8')
  const script=join(resolve('perf/out'), 'compare-'+id+'.mjs')
  // Put the adapter next to the kit, so the same lib/ and fixtures/ resolve.
  const adapted=source.replaceAll("from './","from '../kit/").replace("'perf/out/"+name+"/' + side","(side==='a' ? process.env.A_BUILD : process.env.B_BUILD)")
  assert.ok(adapted.includes('process.env.A_BUILD'))
  writeFileSync(script,adapted)
  mkdirSync(out,{recursive:true})
  const manifest=join(out,'builds.json')
  const builds={a:artifact(a),b:artifact(b)}
  if(existsSync(manifest))assert.deepEqual(JSON.parse(readFileSync(manifest)),builds,'Results must belong to the same builds')
  else output(manifest,builds)
  process.env.A_BUILD=resolve(a)
  process.env.B_BUILD=resolve(b)
  await launch(script,[job==='gpu'?'gpu':'ab',out,...args])
}else throw Error('Expected snapshot, build, ab, frames, drag, site, serve, select, controls, first-glass, gpu, tabs or transitions')
