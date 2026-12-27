// Run in the repository root before committing the working tree.
import { execFileSync } from 'node:child_process'
import { writeFileSync,statSync } from 'node:fs'
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:16*1024*1024,stdio:['ignore','pipe','pipe']}).split('\0').filter(Boolean)
const changed=git('diff','HEAD','--numstat','-z').map(row=>{const [add,del,file]=row.split('\t');return {file,add,del}})
const added=git('ls-files','--others','--exclude-standard','-z').filter(f=>!f.startsWith('perf/results/performance-20261227/'))
const rows=[...changed,...added.map(file=>({file}))].sort((a,b)=>a.file.localeCompare(b.file))
const records=new Map()
const inventory=['# 本地文件清单','','基于 main 的 '+execFileSync('git',['rev-parse','--short','HEAD'],{encoding:'utf8'}).trim()+'。清单包含本轮引擎优化，排除本报告目录及 Git 忽略的构建缓存。新增表示未跟踪，不能据此推断作者。历史性能记录另按报告目录汇总。','','|相对路径|变更|新增行|删除行|字节|','|---|---|---:|---:|---:|']
let bytes=0
for(const row of rows){
  const size=statSync(row.file).size
  if(row.file.startsWith('perf/results/')){
    const folder=row.file.split('/')[2]
    const group=records.get(folder)??{n:0,size:0}
    group.n++;group.size+=size;records.set(folder,group)
    bytes+=size
  }else inventory.push('|['+row.file+'](../../../'+row.file+')|'+(row.add===undefined?'新增':'修改')+'|'+(row.add??'')+'|'+(row.del??'')+'|'+size+'|')
}
inventory.push('','## 历史性能记录','','|目录|文件数|字节|','|---|---:|---:|')
for(const [folder,v]of records)inventory.push('|['+folder+'](../'+folder+'/)|'+v.n+'|'+v.size+'|')
writeFileSync(new URL('inventory.md',import.meta.url),inventory.join('\n')+'\n')
console.log({modified:changed.length,untracked:added.length,results:added.filter(f=>f.startsWith('perf/results/')).length,bytes})
