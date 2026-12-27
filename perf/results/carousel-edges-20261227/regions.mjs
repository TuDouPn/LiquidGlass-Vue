// Run on the original DPR 2 recordings before removing the temporary builds.
import assert from 'node:assert/strict'
import { readFileSync,writeFileSync,copyFileSync } from 'node:fs'
import { decodePng } from '../../lib/png.mjs'
const base=process.argv[2]||'perf/out/carousel-edges/frames'
const rows=[]
for(let i=0;i<157;i++){
  const images=['a','accepted'].map(side=>{
    const path=base+'/'+side+'/carousel@2x/f'+String(i).padStart(4,'0')+'.png'
    if(i===10||i===0)copyFileSync(path,new URL(side+'-'+i+'.png',import.meta.url))
    return decodePng(readFileSync(path))
  })
  const [a,b]=images
  assert.ok(images.every(im=>im.width===786 && im.height===1560))
  const stats={frame:i,edge:0,center:0,outside:0,centerMax:0,fringe:0,controls:0,controlsMax:0}
  for(let y=0;y<a.height;y++)for(let x=0;x<a.width;x++){
    const offset=(y*a.width+x)*4
    let diff=0
    for(let c=offset;c<offset+4;c++)diff=Math.max(diff,Math.abs(a.data[c]-b.data[c]))
    if(!diff) continue
    if(y<624 || y>=934 || x<70 || x>=716) {
      stats.outside++
      if(y>=624 && y<934 && (x===69||x===716)) stats.fringe++
      if(y>=950 && y<1060) {stats.controls++;stats.controlsMax=Math.max(stats.controlsMax,diff)}
    }
    else if(x<160 || x>=626)stats.edge++
    else {stats.center++;stats.centerMax=Math.max(stats.centerMax,diff)}
  }
  rows.push(stats)
}
writeFileSync(new URL('result/regions.json',import.meta.url),JSON.stringify(rows,null,2)+'\n')
for(const key of ['edge','center','outside','fringe','controls','controlsMax','centerMax'])console.log(key,rows.filter(s=>s[key]).length,rows.reduce((n,s)=>n+s[key],0),'max',Math.max(...rows.map(s=>s[key])))
console.log(rows.slice(0,3),rows.at(-1))
