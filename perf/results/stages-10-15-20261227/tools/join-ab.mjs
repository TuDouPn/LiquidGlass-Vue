// Resume a run only at a whole-page boundary. Evidence from the last partial
// page is kept outside the timing set, not paired with a later browser.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync,mkdirSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {gzipSync} from 'node:zlib'
import {compare} from '../../../kit/stats.mjs'
import {PAGES} from '../../../kit/pages.mjs'
import {measuresOf} from '../../../kit/measure.mjs'
import {createHash} from 'node:crypto'
const [initial,remaining,out,archive] = process.argv.slice(2)
const parse=f=>JSON.parse(readFileSync(f,'utf8'))
const sha=b=>createHash('sha256').update(b).digest('hex')
const save=(f,v)=>writeFileSync(f,JSON.stringify(v,null,2)+'\n')
const data=parse(join(remaining,'ab.json'))
const {urls,rounds}=data
assert.equal(rounds,4)
const builds=parse(join(initial,'builds.json'))
assert.deepEqual(builds,parse(join(remaining,'builds.json')))
const both={urls,rounds,result:{}}
const source={first:[],second:[],excluded:[],samples:[]}
const path=(side,name)=>join(side,name+'.json')
const clean=v=>JSON.parse(JSON.stringify(v))
for(const p of ['a','b'])mkdirSync(join(out,p),{recursive:true})
mkdirSync(archive,{recursive:true})
for(const {slug} of PAGES){
  const key=slug+'@2x'
  const restarted=!!data.result[key]
  const dir=restarted?remaining:initial
  source[restarted?'second':'first'].push(slug)
  const rows={a:[],b:[]},other=[]
  let mtime=0
  for(let k=0;k<rounds;k++)for(const side of k%2?'ba':'ab'){
    const relative=path(side,key+'-0'+k)
    const f=join(dir,relative)
    const bytes=readFileSync(f)
    const raw=JSON.parse(bytes)
    const time=statSync(f).mtimeMs
    assert.ok(time>=mtime,'Unexpected order: '+relative)
    mtime=time
    assert.equal(raw.page,slug)
    assert.equal(raw.url,urls[side])
    assert.deepEqual(clean(measuresOf(raw)),raw.measures)
    rows[side].push(raw.measures)
    source.samples.push({side,slug,k,sha256:sha(bytes),time:new Date(time).toISOString()})
    writeFileSync(join(out,relative),bytes)
    if(restarted&&existsSync(join(initial,relative)))other.push(relative)
  }
  assert.ok(other.length<8,'Refuse to replace a complete page')
  for(const relative of other){
    const original=readFileSync(join(initial,relative))
    const file=relative.replaceAll('\\','-').replaceAll('/','-')+'.gz'
    writeFileSync(join(archive,file),gzipSync(original))
    source.excluded.push({file,sha256:sha(original),reason:'interrupted before four complete pairs'})
  }
  const computed=clean(compare(rows.a,rows.b))
  if(restarted)assert.deepEqual(computed,data.result[key])
  both.result[key]=computed
}
assert.equal(source.samples.length,200)
assert.equal(source.second.length,Object.keys(data.result).length)
save(join(archive,'resume.json'),source)
save(join(out,'builds.json'),builds)
save(join(out,'ab.json'),both)
console.log('Completed before/after interruption',source.first.length,source.second.length,'excluded',source.excluded.length)
