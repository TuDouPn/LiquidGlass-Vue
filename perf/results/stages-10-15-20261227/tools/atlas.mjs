// Produce an offline browser for verified image representatives.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
const root=join(import.meta.dirname,'../15')
const draft=process.argv.includes('--draft')
const sets=draft?[['film-pilot','试录 · 第八阶段对中间构建']]:[
  ['visual','第八阶段 → 最终版 · 25 页'],
  ['original','原始 0.9.0 → 最终版 · 25 页'],
  ['extra','第八阶段 → 最终版 · 补充交互'],
  ['reentry','第八阶段 → 最终版 · 离屏返回'],
  ['routes','第八阶段 → 最终版 · 官网路由'],
  ['tabs','第八阶段 → 最终版 · Tabs 与 TabBar'],
  ['transitions','第八阶段 → 最终版 · 转场'],
]
const groups=[]
for(const [folder,name] of sets){
  const {entries}=JSON.parse(readFileSync(join(root,folder,'portraits.json')))
  for(const item of entries){
    for(const path of Object.values(item.images))assert.ok(existsSync(join(root,folder,path)))
    assert.ok(existsSync(join(root,folder,item.slug,'strict.json')))
  }
  groups.push({folder,name,entries})
}
const data=JSON.stringify(groups).replaceAll('<','\\u003c')
const html=readFileSync(join(import.meta.dirname,'atlas.html'),'utf8').replace('/*INPUT*/[]',()=>data)
const target=join(root,draft?'atlas-preview.html':'visual.html')
writeFileSync(target,html)
console.log(target,groups.reduce((n,g)=>n+g.entries.length,0),'scenes')
