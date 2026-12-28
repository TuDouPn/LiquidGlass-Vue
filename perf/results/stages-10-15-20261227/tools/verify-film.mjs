// After film.mjs, verify the manifests and archived comparisons. With scratch
// files present, also measure which exact RGBA differences repeat in two runs
// on each build. Never substitute that count for the raw A/B result.
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {decodePng} from '../../../lib/png.mjs'

const [folder,scratch,reference] = process.argv.slice(2)
const read=file=>JSON.parse(readFileSync(file,'utf8'))
const hash=buf=>createHash('sha256').update(buf).digest('hex').slice(0,32)
const blank='300x150:'+hash(Buffer.alloc(300*150*4))
const summary=read(join(folder,'summary.json'))
const builds=read(join(folder,'builds.json'))
if(scratch)assert.deepEqual(read(join(scratch,'identity.json')).builds,builds)
if(reference)assert.deepEqual(read(join(reference,'identity.json')).builds.b,builds.b)
assert.deepEqual(summary.issues,[])
assert.deepEqual(Object.keys(summary.results),summary.list)
const result={rows:{},totals:{}}
for(const slug of summary.list){
  const dir=join(folder,slug)
  const item=summary.results[slug]
  const input=name=>read(join(dir,name+'.json'))
  const refs=item.aa?['a','b','a2','b2']:['a','b']
  const frames={}
  const locate=(s,f)=>{
    const tail=[slug,s,slug+'@2x',f]
    return reference && s.startsWith('b') && existsSync(join(reference,...tail))
      ?join(reference,...tail):join(scratch,...tail)
  }
  for(const s of refs){
    const source=gunzipSync(readFileSync(join(dir,s+'.json.gz')))
    if(scratch)assert.ok(source.equals(readFileSync(locate(s,'frames.json'))),slug+' '+s+' data')
    const rec=JSON.parse(source)
    assert.equal(rec.page,slug)
    assert.equal(rec.dpr,2)
    assert.ok(!rec.problems.length&&!rec.late&&rec.verification?.ok!==false)
    assert.equal(rec.frames.length,item.strict.total)
    assert.equal(rec.url,'http://127.0.0.1:'+(s.startsWith('a')?'5221':'5222'))
    for(const [i,f] of rec.frames.entries()){
      assert.equal(f.f,i)
      assert.match(f.png,/^[a-f0-9]{32}$/)
      assert.ok(Array.isArray(f.canvases))
    }
    frames[s]=rec.frames
  }
  const labels=['strict',...(existsSync(join(dir,'content.json'))?['content']:[]),...(item.aa?['aa','bb','dual','again']:[])]
  const details={}
  for(const label of labels) {
    const j=input(label)
    assert.equal(j.different,item[label].bad)
    assert.equal(j.different,j.details.length)
    assert.equal(j.pages[0].name,slug+'@2x')
    assert.equal(j.pages.length,1)
    assert.ok(!j.late&&!j.pages[0].problems.length)
    details[label]=new Map(j.details.map(x=>[x.f,x]))
    assert.equal(details[label].size,j.different)
    assert.ok(j.details.every(d=>!d.missing && d.f>=0 && d.f<item.strict.total))
    assert.equal(j.details.filter(d=>d.canvasesDiffer).length,item[label].canvases)
    assert.equal(j.details.reduce((t,d)=>t+d.pixels,0),item[label].pixels)
  }
  const row=result.rows[slug]={
    frames:item.strict.total,raw:item.strict.bad,screens:item.strict.total,canvases:item.strict.canvases,
    placeholder:item.content.placeholder,content:item.content.bad,dual:item.dual?.bad??item.content.bad,
    again:item.again?.bad??item.content.bad,repeat:!!item.aa,
    common:0,pixelFrames:0,pixels:0,max:0,canvasFrames:0,slots:0,
  }
  row.screens=Array.from(details.strict.values()).filter(d=>d.pixels>0).length
  const compared=[]
  const ignoreBlank=!!details.content
  const sameCanvas=(v,w)=>v===w||(ignoreBlank&&v===blank&&w==='0')
  for(let i=0;i<row.frames;i++){
    const [a,b,a2,b2]=refs.map(s=>frames[s][i])
    const eq=a.canvases.join('|')===b.canvases.join('|')
    assert.equal(!eq,!!details.strict.get(i)?.canvasesDiffer,slug+' canvas '+i)
    if(a.png===b.png)assert.equal(details.strict.get(i)?.pixels??0,0)
    if(!a2 || !details.dual.has(i)||!details.again.has(i))continue
    row.common++
    const slots=[]
    const n=Math.max(a.canvases.length,b.canvases.length,a2.canvases.length,b2.canvases.length)
    for(let k=0;k<n;k++){
      const x=a.canvases[k],y=b.canvases[k]
      if(!sameCanvas(x,y)&&a2.canvases[k]===x&&b2.canvases[k]===y)slots.push(k)
    }
    if(slots.length)row.canvasFrames++
    row.slots+=slots.length
    if(!scratch)continue
    const info={i,slots,pixels:0,max:0,box:null}
    if(details.dual.get(i).pixels && details.again.get(i).pixels){
      const file='f'+String(i).padStart(4,'0')+'.png'
      const decoded=new Map()
      const pics=refs.map(s=>{
        const bytes=readFileSync(locate(s,file))
        const key=frames[s][i].png
        assert.equal(hash(bytes),key)
        if(!decoded.has(key))decoded.set(key,decodePng(bytes))
        return decoded.get(key)
      })
      const {width:w,height:h}=pics[0]
      assert.ok(pics.every(p=>p.width===w&&p.height===h))
      const [x,y,u,v]=pics.map(p=>p.data)
      let left=w,top=h,right=-1,bottom=-1
      for(let j=0;j<x.length;j+=4){
        let max=0
        for(let k=j;k<j+4;k++){
          if(x[k]!==u[k]||y[k]!==v[k]){max=0;break}
          max=Math.max(max,Math.abs(x[k]-y[k]))
        }
        if(!max)continue
        info.max=Math.max(info.max,max)
        info.pixels++
        const px=(j/4)%w, py=Math.floor((j/4)/w)
        left=Math.min(left,px);right=Math.max(right,px)
        top=Math.min(top,py);bottom=Math.max(bottom,py)
      }
      if(info.pixels) {
        info.box=[left,top,right,bottom]
        row.pixelFrames++
        row.pixels+=info.pixels
        row.max=Math.max(row.max,info.max)
      }
    }
    compared.push(info)
  }
  const stable=join(dir,'repeated.json')
  if(scratch)writeFileSync(stable,JSON.stringify(compared,null,2)+'\n')
  else for(const p of read(stable)){
    if(p.pixels){
      row.pixelFrames++
      row.pixels+=p.pixels
      row.max=Math.max(row.max,p.max)
    }
  }
  if(item.sample)for(const [s,png] of Object.entries(item.sample.images)){
    assert.equal(hash(readFileSync(join(dir,png))),frames[s][item.sample.f].png)
  }
  for(const [k,n] of Object.entries(row)){
    if(typeof n!=='number')continue
    result.totals[k]=k==='max'?Math.max(n,result.totals[k]||0):n+(result.totals[k]||0)
  }
}
for(const [a,b] of Object.entries({frames:'frames',raw:'strict',content:'content',dual:'dual',again:'repeat'})){
  assert.equal(result.totals[a],summary.totals[b])
}
const archive=join(folder,'verified.json')
if(scratch)writeFileSync(archive,JSON.stringify(result,null,2)+'\n')
else assert.deepEqual(result,read(archive))
console.log(folder,result.totals)
