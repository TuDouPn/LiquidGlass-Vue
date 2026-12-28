// Process saved production runs without a browser. a = prior Vue, b = new Vue, c = React.
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { compare, median, quantile, round } from '../../kit/stats.mjs'
const out = (path,data) => writeFileSync(new URL(path,import.meta.url),data)
const report = {}, rows = []
for (const [series,name] of [['all','slider'],['all','sliders'],['last','sliders'],['gpu','sliders']]) {
  const sides={a:[],b:[],c:[]}
  let first
  for (let i=0;i<4;i++) for (const side of ['abc','cba','bac','cab'][i]) {
    const file=name+'-'+i+side
    const r=JSON.parse(readFileSync('perf/out/slider28/cross/'+series+'/'+file+'.json'))
    assert.ok(r.ok && !r.dump.hidden && !r.log.length && !r.errors.length && r.cpu===6 && r.dpr===2)
    assert.ok(r.dump.contexts.length && r.dump.contexts.every(c=>c.state==='live'))
    const {before,after,feedback,painted}=r.extra
    const count=name==='slider'?1:8
    assert.deepEqual(before.viewport,[393,780,2])
    assert.deepEqual(after.values,Array(count).fill(83))
    assert.deepEqual(before.values,Array(count).fill(40))
    assert.equal(painted.filter(Boolean).length,count)
    const shape=[before.main,after.canvases.filter(([w,h])=>w&&h),[...new Set(after.history)],r.gpu]
    first??=shape
    assert.deepEqual(shape,first)
    const moves=feedback.slice(1,-1)
    assert.equal(feedback[0].type,'pointerdown')
    assert.equal(feedback.at(-1).type,'pointerup')
    assert.ok(moves.length===24 && moves.every(e=>e.type==='pointermove' && e.copied>=e.received && e.received>=e.at))
    const w=r.dump.wins.find(x=>x.name==='motion')
    const sum=(...keys)=>keys.reduce((s,k)=>s+(w.ms['g2d.'+k]??0),0)
    const copies=(w.n['g2d.drawImageGL']??0)+(w.n['g2d.drawImage']??0)
    const copy=sum('drawImageGL','drawImage','transferGL','closeGL')
    assert.equal(w.n['g2d.transferGL']??0,w.n['g2d.closeGL']??0)
    const waits=moves.map(e=>e.copied-e.at)
    const m={first:r.measures['load.firstGlass'], down:r.measures.downToCopy,
      delivery:median(moves.map(e=>e.received-e.at)),afterDelivery:median(moves.map(e=>e.copied-e.received)),
      move:median(waits),p95:quantile(waits,.95),distinct:new Set(moves.map(e=>e.copied)).size,
      copies,copy,us:1000*copy/copies,blits:w.n['gl.blitFramebuffer']??0,script:r.measures['motion.scriptSum'],
      gapP99:r.measures['motion.gapP99'],draws:r.measures['motion.draws'],uploadMP:r.measures['motion.uploadMP']}
    if(series==='gpu'){
      const q=r.extra.queries.ctx[0]
      assert.ok(q.ext && !q.disjoint && !q.left && q.counts['motion drawArrays']===m.draws)
      const time=k=>q.sums['motion '+k]??0
      m.draw=time('drawArrays')
      m.upload=time('texImage2D')+time('texSubImage2D')
      m.mip=time('generateMipmap')
      m.blit=time('blitFramebuffer')
      m.clear=time('clear')
      m.gpu=m.draw+m.upload+m.mip+m.blit+m.clear
    }
    sides[side].push(m)
    rows.push({series,file,...m})
  }
  report[series+'-'+name]={before:compare(sides.a,sides.b),upstream:compare(sides.c,sides.b)}
}
const keys=[...new Set(rows.flatMap(Object.keys))]
out('rounds.csv',[keys.join(','),...rows.map(r=>keys.map(k=>round(r[k],4)).join(','))].join('\n')+'\n')
out('stats.json',JSON.stringify(report,null,2)+'\n')
const lines=['# 四轮配对结果','','时间单位为 ms，us 为每次复制的微秒数，uploadMP 为上传的百万像素。↑ 和 ↓ 表示达到门槛，· 表示未过门槛。次数只用于描述工作量。']
for (const [key,{before,upstream}] of Object.entries(report)) {
  lines.push('','## '+key,'','|指标|原 Vue|上游|新 Vue|相对原 Vue|相对上游|','|---|---:|---:|---:|---:|---:|')
  const delta = s=>s.delta+' '+({same:'·',gain:'↓',loss:'↑'})[s.verdict]
  for (const [k,m] of Object.entries(before)) {
    assert.equal(m.n,4)
    const u=upstream[k]
    lines.push('|'+[k,m.a,u.a,m.b,delta(m),delta(u)].join('|')+'|')
  }
}
out('tables.md',lines.join('\n')+'\n')
