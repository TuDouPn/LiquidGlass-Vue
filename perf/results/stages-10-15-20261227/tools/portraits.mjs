// Keep one verified pair per scene for the offline visual index. Other frames
// retain their original PNG and canvas hashes plus the strict and repeated comparisons.
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'

const [folder,scratch,reference]=process.argv.slice(2)
const read=f=>JSON.parse(readFileSync(join(folder,f),'utf8'))
const hash=buf=>createHash('sha256').update(buf).digest('hex').slice(0,32)
const {list,results,issues}=read('summary.json')
assert.equal(issues.length,0)
const {rows}=read('verified.json')
const labels=['a','b']
const known=new Map()
const index={entries:[],saved:0,bytes:0}
const target=join(folder,'portraits.json')
for(const slug of list){
  const entry=results[slug]
  const summary=rows[slug]
  const frames=Object.fromEntries(labels.map(id=>[id,JSON.parse(gunzipSync(readFileSync(join(folder,slug,id+'.json.gz')))).frames]))
  const strict=read(slug+'/strict.json')
  const content=existsSync(join(folder,slug,'content.json'))?read(slug+'/content.json'):strict
  const repeated=read(slug+'/repeated.json')
  for(const [side,file] of Object.entries(entry.sample?.images||{})){
    if(!labels.includes(side))continue
    known.set(frames[side][entry.sample.f].png,slug+'/'+file)
  }
  const states=Array.from({length:summary.frames},()=>0)
  for(const f of strict.details)states[f.f]=1
  for(const f of content.details)states[f.f]=2
  for(const f of repeated){
    if(f.slots.length)states[f.i]=3
    if(f.pixels)states[f.i]=4
  }
  assert.equal(states.filter(Boolean).length,summary.raw)
  assert.equal(states.filter(x=>x>=2).length,summary.content)
  assert.equal(states.filter(x=>x===4).length,summary.pixelFrames)
  const top=repeated.filter(r=>r.pixels||r.slots.length).sort((a,b)=>b.pixels-a.pixels||b.max-a.max||b.slots.length-a.slots.length||a.i-b.i)[0]
  const pick=top?.i??entry.sample?.f??Math.floor(summary.frames*.38)
  const images={}
  for(const id of labels){
    const key=frames[id][pick].png
    let file=known.get(key)
    if(!file){
      file=slug+'/'+id+'-sample-'+pick+'.png'
      if(!existsSync(join(folder,file))){
        const name='f'+String(pick).padStart(4,'0')+'.png'
        const tail=join(slug,id,slug+'@2x',name)
        const source=reference&&id==='b'&&existsSync(join(reference,tail))?join(reference,tail):join(scratch,tail)
        const png=readFileSync(source)
        assert.equal(hash(png),key)
        writeFileSync(join(folder,file),png)
      }
      index.saved++
      index.bytes+=readFileSync(join(folder,file)).length
      known.set(key,file)
    }
    assert.equal(hash(readFileSync(join(folder,file))),key)
    images[id]=file
  }
  const raw=strict.details.find(f=>f.f===pick)
  index.entries.push({slug,...summary,states:states.join(''),images,pick,peak:top||null,strictPixels:raw?.pixels||0,strictMax:raw?.most||0})
}
assert.ok(index.entries.length)
if(scratch)writeFileSync(target,JSON.stringify(index,null,2)+'\n')
else assert.deepEqual(index,read('portraits.json'))
console.log(folder,index.entries.length,'representatives,',index.saved,'extra PNG,',index.bytes,'bytes')
