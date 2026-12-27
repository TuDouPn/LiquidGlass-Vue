// Verify local report links and machine-readable evidence. No network.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {join,dirname,resolve,relative,extname} from 'node:path'
import {gunzipSync} from 'node:zlib'

const current=resolve(import.meta.dirname,'..')
const previous=resolve(current,'../overall-vue-090-react-404-20261226')
const output=join(current,'evidence.sha256')
const make=process.argv.includes('--save')
const draft=process.argv.includes('--draft')
const sha=buf=>createHash('sha256').update(buf).digest('hex')
const rel=file=>relative(current,file).replaceAll('\\','/')
const rows=[],missing=[],issues=[]
let checked=0,external=0,json=0,size=0
function links(file,text) {
  const body=text.replace(/^\x60\x60\x60[^\n]*\n[\s\S]*?^\x60\x60\x60[^\n]*$/gm,'')
  for(const m of body.matchAll(/\]\((?:<([^>]+)>|([^\s)]+))(?:\s+"[^"]*")?\)/g)){
    const ref=(m[1]||m[2]).split(/[?#]/)[0]
    if(!ref)continue
    if(/^(?:https?:|mailto:)/i.test(ref)){external++;continue}
    const target=resolve(dirname(file),decodeURIComponent(ref))
    if(!existsSync(target))missing.push([rel(file),ref])
    else checked++
  }
}
for(const root of [current,previous])for(const f of readdirSync(root,{recursive:true,withFileTypes:true})){
  if(!f.isFile())continue
  const path=join(f.parentPath,f.name)
  if(path===output)continue
  const raw=readFileSync(path)
  rows.push(sha(raw)+'  '+rel(path))
  size+=raw.length
  if(extname(f.name)==='.md')links(path,raw.toString())
  if(!/\.(?:jsonl?|json\.gz)$/i.test(f.name))continue
  try{
    const bytes=path.endsWith('.gz')?gunzipSync(raw):raw
    const text=bytes.toString('utf8').replace(/^\uFEFF/,'')
    if(/[a-z]:[\\/]+Users[\\/]+(?!Public|<user>)/i.test(text))issues.push([rel(path),'user path'])
    if(/_authToken\s*=|-----BEGIN (?:EC |OPENSSH |RSA )?PRIVATE KEY-----/.test(text))issues.push([rel(path),'sensitive data'])
    if(f.name.endsWith('.jsonl'))text.trim().split(/\r?\n/).filter(Boolean).forEach(row=>JSON.parse(row))
    else JSON.parse(text)
    json++
  }catch(e){issues.push([rel(path),e.name])}
}
const perf=resolve(current,'../../README.md')
links(perf,readFileSync(perf,'utf8'))
const manifest=rows.sort().join('\n')+'\n'
console.log({files:rows.length,localLinks:checked,externalSkipped:external,json,bytes:size,
  missing:missing.length,issues:issues.length,hash:sha(manifest)})
if(missing.length||issues.length)console.log([...missing,...issues].slice(0,25))
if(!draft){
  assert.ok(!missing.length&&!issues.length)
  if(make)writeFileSync(output,manifest)
  else assert.equal(sha(readFileSync(output)),sha(manifest),'Local archive changed since the last check')
}
