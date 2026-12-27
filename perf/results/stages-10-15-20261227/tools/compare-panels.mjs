// node compare-panels.mjs <folder> settled-a final <name>
// Derive pixel counts from unmodified browser captures. The HTML works offline.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {decodePng} from '../../../lib/png.mjs'

const [dir,a,b,stem='compare']=process.argv.slice(2)
const files=[a,b].map(side=>JSON.parse(readFileSync(join(dir,side,'panels.json'))))
const [base,candidate]=files
assert.deepEqual(base.kinds,candidate.kinds)
assert.deepEqual(base.modes,candidate.modes)
const read=(side,key)=>{
  const path=side+'/'+key+'.png'
  const bytes=readFileSync(join(dir,path))
  const image=decodePng(bytes)
  const hash=createHash('sha256').update(image.data).digest('hex')
  return {path,image,hash}
}
const rows=[]
for(const kind of base.kinds)for(const mode of base.modes)for(const name of ['hybrid','frosted','liquid','light','submenu']){
  if(name==='submenu'&&!['menu','dropdown-menu'].includes(kind))continue
  const key=[mode,kind,name].join('-')
  const [x,y]=[a,b].map(side=>read(side,key))
  const [rx,ry]=files.map(f=>f.results.find(r=>r.name===name&&r.mode===mode&&r.kind===kind))
  assert.ok(rx&&ry,key)
  const {width,height}=x.image
  assert.ok(width===y.image.width&&height===y.image.height,key)
  let pixels=0,most=0,x0=width,x1=0,y0=height,y1=0
  if(x.hash!==y.hash)for(let i=0;i<x.image.data.length;i+=4){
    let delta=0
    for(let c=0;c<4;c++)delta=Math.max(delta,Math.abs(x.image.data[i+c]-y.image.data[i+c]))
    if(!delta)continue
    pixels++
    most=Math.max(most,delta)
    const col=i/4%width,row=Math.floor(i/4/width)
    x0=Math.min(x0,col); x1=Math.max(x1,col); y0=Math.min(y0,row); y1=Math.max(y1,row)
  }
  const meta=(shot,r)=>({path:shot.path,hash:shot.hash,ok:r.ok,deadline:r.byDeadline,
    color:mode==='gl'?r.actual?.lens?.rgb:r.actual?.rgba?.slice(0,3),
    amount:mode==='gl'?r.actual?.lens?.tint:r.actual?.rgba?.[3]/255})
  rows.push({kind,mode,name,key,width,height,pixels,most,bbox:pixels?[x0,y0,x1,y1]:null,change:!['liquid','light'].includes(name),
    a:meta(x,rx),b:meta(y,ry)})
}
const summary={
  examples:rows.length, expectedSame:rows.filter(r=>!r.change).length,
  unexpected:rows.filter(r=>!r.change&&r.pixels).map(r=>r.key),
  missing:rows.filter(r=>r.change&&!r.pixels).map(r=>r.key),
  failed:rows.filter(r=>!r.a.ok||!r.b.ok).map(r=>r.key),
}
const data=JSON.stringify({summary,rows})
writeFileSync(join(dir,stem+'.json'),JSON.stringify({summary,rows},null,2)+'\n')
const template=readFileSync(join(import.meta.dirname,'panel-view.html'),'utf8')
writeFileSync(join(dir,stem+'.html'),template.replace('/*ROWS*/null',data.replaceAll('<','\\u003c')))
console.log(summary)
if(summary.failed.length||summary.missing.length)process.exitCode=1
