import {compare} from '../../kit/stats.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
// Retain the official verdict and show sensitivity to a task straddling FCP.
const output={}
for(const name of ['select','menu']){
 const [a,b]=['a','b'].map(side=>Array.from({length:4},(_,i)=>{
  const {dump,measures}=JSON.parse(readFileSync(new URL('final/'+side+'/'+name+'@2x-0'+i+'.json',import.meta.url)))
  const {fcp,longtasks}=dump.vitals
  const tasks=longtasks.filter(([t])=>t<dump.wins.find(w=>w.name==='load').t1)
  const crossing=tasks.find(([t,d])=>t<fcp && t+d>fcp)
  return {fcp,official:measures['load.tbt'],longest:measures['load.longest'],crossing,
    afterFcp:tasks.reduce((s,[t,d])=>s+Math.max(0,t+d-Math.max(t+50,fcp)),0)}
 }))
 output[name]={a,b,comparison:compare(a.map(({crossing,...rest})=>rest),b.map(({crossing,...rest})=>rest))}
}
writeFileSync(new URL('blocking.json',import.meta.url),JSON.stringify(output,null,2)+'\n')
