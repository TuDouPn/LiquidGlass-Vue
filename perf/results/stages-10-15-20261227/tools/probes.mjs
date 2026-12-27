// Package only named offline probe sources and synthetic fixtures, no builds, traces or user files.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {existsSync,readFileSync,writeFileSync,readdirSync,statSync} from 'node:fs'
import {join,resolve} from 'node:path'
const work=resolve('perf/out')
const out=import.meta.dirname
const roots=[
  'p10-audit','p10-filter','p10-idle-audit','p10-select','p10-profile',
  'p11-audit','p11-final-audit','p11-integration-review','p11-lifetime','p11-snap','p11-snap2',
  'p12','p12-check','p12-frame','p12-lod-test','p12-mip','p12-radio-audit','p12-reuse-audit',
  'p13','p13-light','p13-loss','p13-popover','p13-review','p13-ssr',
  'p14','p14-beam','p14-fcp','p14-heap','p14-soak-audit','p14-search','p14-submenu','p14-submenu-check',
  'p11-independent','p12-independent','p13-independent','p14-svg-test',
  'p10-formatter','p11-theme','p12-mixed',
]
const extra=new Set(['fixture','cross-fixture','switch-matrix','radio-matrix','browser','edge','inspect','diagnose'])
const hash=data=>createHash('sha256').update(data).digest('hex')
const files={}
function list(dir){
  if(!existsSync(join(work,dir)))return
  for(const e of readdirSync(join(work,dir),{withFileTypes:true})){
    if(!dir.includes('/')&&e.isDirectory()&&(extra.has(e.name)||(dir==='p10-formatter'&&e.name==='overlay')))list(dir+'/'+e.name)
    if(!e.isFile()||/^(?:vite\.|eslint\.|env.d.ts|index.html$)/.test(e.name)&&!dir.includes('/'))continue
    if(!/\.(?:js|ts|vue|mjs|css|html)$/.test(e.name)&&!(dir==='p14/browser'&&/^package(-lock)?.json$/.test(e.name)))continue
    const f=dir+'/'+e.name
    assert.ok(/^[\w./-]+$/.test(f))
    const bytes=readFileSync(join(work,f))
    assert.ok(bytes.length<360000,f)
    assert.ok(!/[a-z]:[\\/]+Users[\\/]+|_authToken\s*=|-----BEGIN (?:EC |OPENSSH |RSA )?PRIVATE KEY-----/i.test(bytes.toString()),f)
    files[f]=[bytes.length,hash(bytes)]
  }
}
for(const r of roots)list(r)
const names=Object.keys(files).sort()
assert.ok(names.length>70)
if(process.argv.includes('--list'))console.log(names.join('\n'))
else{
  const archive=join(out,'probes.tar.gz')
  function run(args,input){
    const r=spawnSync('tar',args,{cwd:work,windowsHide:true,input,encoding:'utf8'})
    assert.equal(r.status,0,r.stderr)
    return r.stdout
  }
  run(['-czf',archive,'-T','-'],names.join('\n')+'\n')
  assert.deepEqual(run(['-tzf',archive]).trim().split(/\r?\n/).sort(),names)
  writeFileSync(join(out,'probes.json'),JSON.stringify({total:names.length,sha256:hash(readFileSync(archive)),files},null,2)+'\n')
  console.log(names.length,'files',statSync(archive).size,'bytes')
}
