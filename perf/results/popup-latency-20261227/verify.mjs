import {compare} from '../../kit/stats.mjs'
import {measuresOf} from '../../kit/measure.mjs'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
const [phase,...names]=process.argv.slice(2)
const get=(path,gz=false)=>{
  const bytes=readFileSync(new URL(path+'.json'+(gz?'.gz':''),import.meta.url))
  return JSON.parse(gz?gunzipSync(bytes):bytes)
}
const site=phase.startsWith('site')
assert.deepEqual(get(phase+'/builds').a,get((site?'site':'b')+'/builds').a)
const cost={}
const lines=['# '+phase+' · 弹层逐项计时','','每组四轮中位数，时间单位 ms。过门槛的数值下降标为 gain，增加标为 loss。次数、面积与耗时需分别解读。未记录到完整配对的指标不用于结论。']
for(const name of names){
  const raw={a:[],b:[]}, menu=name.startsWith('menu')
  const count=Number(name.match(/\d+/)?.[0])
  const work={a:[],b:[]}
  for(let i=0;i<4;i++)for(const side of i%2?'ba':'ab'){
    const x=get(phase+'/'+name+'-'+i+side,true)
    assert.ok(x.ok && !x.dump.hidden && x.dpr===2 && x.cpu===6 && (site||/NVIDIA/.test(x.gpu)))
    assert.equal(x.page,name)
    assert.equal(x.side,side)
    assert.equal(x.round,i)
    if(site){
      assert.ok(x.extra.outcome.ok)
      assert.deepEqual(x.dump.viewport.inner,[393,780])
      assert.equal(x.dump.viewport.scale,1)
    }else{
      assert.ok(x.extra.focus && !x.extra.open)
      assert.deepEqual(x.extra.viewport,[393,780,2])
      assert.deepEqual(x.extra.actions,['2'])
      if(!menu)assert.ok(x.extra.value.includes('City 2'))
    }
    assert.equal(x.log.length+x.errors.length,0)
    assert.ok(x.dump.contexts.length&&x.dump.contexts.every(c=>c.state==='live'))
    const w=x.dump.wins.find(win=>win.name==='motion')
    const events=w.inputs.filter(e=>e.type==='pointerdown'||e.type==='keydown')
    assert.equal(events.length,2)
    const t=x.extra.times
    const end=site?events[1].ts:t.start+t.second
    if(site)assert.ok(t.glass>0&&t.glass<end-t.start)
    else {
      assert.equal(t.count,count)
      assert.ok(t.extent>0)
    }
    assert.ok(t.dom>0 && t.text>=t.dom && t.unlock>=t.text && end-t.start>=t.unlock)
    if(!menu)assert.ok(t.locked)
    const m=measuresOf(x)
    for(const k of ['dom','click','text','unlock','glass'])if(t[k])m['open.'+k]=t[k]
    const frames=w.frames.filter(f=>f.ts+f.gap>=t.start&&f.ts<end)
    if(x.hold){
      assert.ok(t.glass>0&&t.glass<t.second)
      const early=frames.filter(f=>f.ts<t.start+1500)
      m['open.earlyCopies']=early.reduce((s,f)=>s+(f.n['g2d.drawImageGL']??0),0)
      m['open.earlyMax']=Math.max(...early.map(f=>f.gap))
      m['open.earlyOver50']=early.filter(f=>f.gap>50).length
    }
    m['open.maxGap']=Math.max(...frames.map(f=>f.gap))
    m['open.over50']=frames.filter(f=>f.gap>50).length
    if(!site)m['open.rafMs']=frames.reduce((s,f)=>s+f.script,0)
    assert.deepEqual(JSON.parse(JSON.stringify(m)),x.measures)
    raw[side].push(x.measures)
    const wins=x.dump.wins.filter(win=>['load','idle','motion'].includes(win.name))
    const total=(kind,key)=>wins.reduce((s,win)=>s+(win[kind][key]??0),0)
    const {longtasks,fcp}=x.dump.vitals
    const endLoad=wins[0].t1
    work[side].push({
      'load.tbtOverlap':longtasks.reduce((s,[start,ms])=>s+Math.max(0,Math.min(endLoad,start+ms)-Math.max(fcp,start)-50),0),
      'load.links':wins[0].n['gl.linkProgram']??0,
      'motion.links':w.n['gl.linkProgram']??0,
      'all.links':total('n','gl.linkProgram'),
      'all.copies':total('n','g2d.drawImageGL'),
      'all.copyMs':total('ms','g2d.drawImageGL'),
      'all.draws':total('n','gl.drawArrays'),
      'all.rafMs':total('ms','script.raf'),
      'motion.copyPerCall':(w.ms['g2d.drawImageGL']??0)/Math.max(1,w.n['g2d.drawImageGL']??0),
    })
  }
  const result=compare(raw.a,raw.b)
  // JSON encodes the rounded value -0 as 0.
  assert.deepEqual(JSON.parse(JSON.stringify(result)),get(phase+'/'+name))
  cost[name]=compare(work.a,work.b)
  console.log(name,'8 valid')
  lines.push('','## ['+name+']('+name+'.json)','','|指标|对照|候选|差值|门槛|增加轮数|配对数|判定|','|---|---:|---:|---:|---:|---:|---:|---|')
  for(const [key,s]of Object.entries({...result,...cost[name]})){
    lines.push('|'+[key,s.a,s.b,s.delta,s.bar,s.up,s.n,s.n===4?s.verdict:'insufficient'].join('|')+'|')
  }
}
writeFileSync(new URL(phase+'/cost.json',import.meta.url),JSON.stringify(cost,null,2)+'\n')
writeFileSync(new URL(phase+'/metrics.md',import.meta.url),lines.join('\n')+'\n')
