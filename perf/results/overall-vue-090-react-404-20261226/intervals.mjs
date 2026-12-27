// Offline diagnosis, independent of the timing probe. A frame covers [ts,ts+gap).
import { readFileSync,writeFileSync,readdirSync } from 'node:fs'
import { join } from 'node:path'
import { median,round } from '../../kit/stats.mjs'
const folder = 'perf/out/p9/cross/all'
const csv = [], groups = {}
for(const file of readdirSync(folder).filter(f=>/^[a-z0-9]+-\d[abc]\.json$/.test(f)).sort()){
  const { page,dump,ok } = JSON.parse(readFileSync(join(folder,file)))
  if (!ok) continue
  const side = file.at(-6)
  const {inputs,frames} = dump.wins.find(w=>w.name==='motion')
  const presses = inputs.filter(i=>i.type==='pointerdown')
  const peak = frames.reduce((max, f)=>f.gap>max.gap ? f : max)
  const phase = f => presses.length ? presses.filter(p=>f.ts+f.gap>p.ts).length : 0
  const stats = {
    sample:file.slice(0,-5), phase:phase(peak), gap:peak.gap,
    startFromFirstPress:presses.length ? peak.ts-presses[0].ts : null,
    firstMax:Math.max(0,...frames.filter(f=>phase(f)===1).map(f=>f.gap)),
    secondMax:Math.max(0,...frames.filter(f=>phase(f)===2).map(f=>f.gap)),
    script:peak.script, status:peak.ms['sync.getProgramParameter']??0,
    read:peak.ms['sync.getImageData']??0, copy:peak.ms['g2d.drawImageGL']??0,
    upload:(peak.ms['gl.texImage2D']??0)+(peak.ms['gl.texSubImage2D']??0),
    mip:peak.ms['gl.generateMipmap']??0, styles:peak.n['layout.style']??0,
    rects:peak.n['layout.rect']??0, draws:peak.n['gl.drawArrays']??0,
    copies:peak.n['g2d.drawImageGL']??0, over50:frames.filter(f=>f.gap>50).length,
    over100:frames.filter(f=>f.gap>100).length,
  }
  if(!csv.length) csv.push(Object.keys(stats).join(','))
  csv.push(Object.values(stats).map(x=>Number.isFinite(x)?round(x,3):x).join(','))
  const key = page+'-'+side
  ;(groups[key]??=[]).push(stats)
}
for(const [key,rows] of Object.entries(groups)){
  if (rows.length!==4) continue
  const fields = ['gap','firstMax','secondMax','script','status','read','copy','upload','over50']
  console.log(key,rows.map(r=>r.phase).join(''),...fields.map(k=>round(median(rows.map(r=>r[k])))))
}
if (process.argv.includes('--save')) {
  if(csv.length!==157) throw Error('Missing samples')
  writeFileSync(join(import.meta.dirname,'cross/intervals.csv'),csv.join('\n')+'\n')
}
