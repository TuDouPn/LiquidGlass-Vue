// Recheck the historical budget with *each* of the two independent samples
// of the final website. Keep the four-pair experiments separate.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {median} from '../../../kit/stats.mjs'

const root=join(import.meta.dirname,'../15')
const draft=process.argv.includes('--draft')
const out=draft?resolve('perf/out/night'):root
const read=(dir,name)=>JSON.parse(readFileSync(join(root,dir,name+'.json')))
const dirA=draft?'test13':'base'
const dirB=draft?'test13':'previous'
const first=read(dirA,'budget'),second=read(dirB,'budget')
const budget=readFileSync(resolve(import.meta.dirname,'../../../budget.json'))
const hash=createHash('sha256').update(budget).digest('hex')
const limits=JSON.parse(budget).pages
const keys=Object.keys(first.pages).sort()
assert.equal(first.sha256,hash)
assert.equal(second.sha256,hash)
assert.deepEqual(Object.keys(second.pages).sort(),keys)
if(!draft){
  assert.deepEqual(keys,Object.keys(limits).sort())
  assert.deepEqual(read(dirA,'builds').b,read(dirB,'builds').b)
}
const fields={pictures:['load.dd','motion.dd'],uploads:['load.uploads','motion.uploads'],contexts:['ctx.live'],lateFrames:['motion.late']}
const data=[]
const over={original:[],previous:[],finalFirst:[],finalSecond:[],repeat:[],repeatNew:[],once:[]}
const pages=Object.fromEntries(Object.keys(over).map(key=>[key,new Set()]))
const count=(group,id,key)=>{over[group].push(id);pages[group].add(key)}
for(const key of keys){
  const experiments=[dirA,dirB].map((dir,index)=>{
    const validation=read(dir,'validation')
    assert.equal(validation.issues.length,0)
    assert.equal(validation.missing.length,0)
    const row=(index===0?first:second).pages[key]
    const sample={}
    for(const side of 'ab'){
      const raw=[0,1,2,3].map(i=>{
        const file=join(root,dir,side,key+'-0'+i+'.json.gz')
        return JSON.parse(gunzipSync(readFileSync(file))).measures
      })
      for(const [metric,terms] of Object.entries(fields)){
        const values=raw.map(r=>terms.reduce((sum,t)=>sum+(r[t]??0),0))
        const m=median(values)
        assert.equal(row[metric].limit,limits[key][metric])
        assert.equal(m,row[metric][side])
        sample[metric]??={}
        sample[metric][side]={median:m,above:values.filter(n=>n>limits[key][metric]).length,values}
      }
    }
    return sample
  })
  for(const metric of Object.keys(fields)){
    const id=key+'/'+metric, limit=limits[key][metric]
    const a=experiments[0][metric],b=experiments[1][metric]
    const samples={original:a.a,finalFirst:a.b,previous:b.a,finalSecond:b.b}
    const flags={}
    for(const [group,sample] of Object.entries(samples)){
      flags[group]=sample.median>limit
      if(flags[group])count(group,id,key)
    }
    if(flags.finalFirst&&flags.finalSecond){
      count('repeat',id,key)
      if(!flags.previous)count('repeatNew',id,key)
    }
    if(flags.finalFirst!==flags.finalSecond)count('once',id,key)
    data.push({key,metric,limit,...samples,flags})
  }
}
for(const [label,ref] of Object.entries({original:first.over.a,previous:second.over.a,finalFirst:first.over.b,finalSecond:second.over.b})){
  assert.deepEqual([...over[label]].sort(),ref.map(r=>r.key+'/'+r.name).sort())
}
const summary=Object.fromEntries(Object.entries(over).map(([k,v])=>[k,{fields:v.length,pages:pages[k].size}]))
const csv=['page,metric,limit,original,finalFirst,previous,finalSecond,overOriginalRounds,overFirstRounds,overPreviousRounds,overSecondRounds']
for(const d of data){
  const samples=[d.original,d.finalFirst,d.previous,d.finalSecond]
  csv.push([d.key,d.metric,d.limit,...samples.map(r=>r.median),...samples.map(r=>r.above)].join(','))
}
writeFileSync(join(out,'budget-review.json'),JSON.stringify({hash,summary,over,data},null,2)+'\n')
writeFileSync(join(out,'budget-review.csv'),csv.join('\n')+'\n')
console.log(keys.length,'pages',data.length,'limits',summary)
console.log('Repeated and not over in previous',over.repeatNew)
