import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { runInNewContext } from 'node:vm'
import assert from 'node:assert/strict'
import ts from 'typescript'

export const hash = s => createHash('sha256').update(s).digest('hex')
export const i18n = (pair,lang) => pair[lang === 'en' ? 1 : 0]
const unique = (rows,key,note) => {
  const keys = rows.map(key)
  const duplicates = keys.filter((k,i) => !k || keys.indexOf(k)!==i)
  assert.deepEqual(duplicates,[],note+': '+duplicates.join('; '))
}
const load = (source,name,scope={}) => {
  // Evaluate only the repository's data declarations. No module loader,
  // file system, network or UI objects are provided to the metadata context.
  const result = ts.transpileModule(source,{
    fileName:name,
    compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,isolatedModules:true},
    reportDiagnostics:true,
  })
  assert.equal(result.diagnostics?.length??0,0,'Invalid metadata in '+name)
  const box = {exports:{}, ...scope}
  runInNewContext(result.outputText,box,{timeout:800,filename:name,contextCodeGeneration:{strings:false,wasm:false}})
  return box.exports
}

// Parse literal pairs without sharing the formatter or its regular expression
// with the site. Preserve raw escapes and all whitespace outside the calls.
function translate(text,lang) {
  const pattern = /\bt\(/g
  let end=0, out='', count=0, match
  while((match=pattern.exec(text))) {
    let i=pattern.lastIndex
    const expect = ch => {
      while (/\s/.test(text[i])) i++
      assert.equal(text[i++],ch,'Unexpected translation syntax near '+text.slice(match.index,match.index+110))
    }
    const literal = () => {
      expect("'")
      const start=i-1
      while(i<text.length && text[i]!=="'") i+=text[i]==='\\' ? 2 : 1
      expect("'")
      return text.slice(start,i)
    }
    const zh=literal()
    expect(',')
    const en=literal()
    expect(')')
    out+=text.slice(end,match.index)+(lang==='en'?en:zh)
    pattern.lastIndex=end=i
    count++
  }
  return {text:out+text.slice(end),count}
}

export function expectedCode(file,lang,packageName,settings={}) {
  const {text,count}=translate(file.source.replaceAll('\r\n','\n'),lang)
  const lines=text.split('\n')
  const locale=lines.findIndex(l=>l==="import { t } from '../locale'")
  if (locale!==-1) lines.splice(locale,1)
  const pos=lines.findIndex(l=>l.endsWith("from '../../components'"))
  assert.ok(pos>=0,'No local component import in '+file.name)
  lines[pos]=lines[pos].slice(0,-"'../../components'".length)+"'"+packageName+"'"
  lines.splice(pos+1,0,"import '"+packageName+"/style.css'")
  let code=lines.join('\n').trim()
  if (settings.surface) code=code.replace(/surface: '(hybrid|frosted)'/,"surface: '"+settings.surface+"'")
  for (const key of ['quick','animatedBackground']) if (settings[key]) code=code.replace(key+': false',key+': true')
  assert.ok(!code.includes("from '../locale'") && !code.includes("from '../../components'") && !/\bt\(/.test(code),file.name+' leaked a private import or translation')
  assert.ok(code.includes('<template>')&&code.includes('</template>')&&code.includes('<script setup'),file.name+' incomplete SFC')
  return {code,count,digest:hash(code),bytes:Buffer.byteLength(code)}
}

export function metadata(src) {
  const site=resolve(src,'site')
  const read=p=>readFileSync(join(site,p),'utf8').replace(/^\uFEFF/,'')
  const pkg=JSON.parse(read('../../package.json'))
  const { catalog }=load(read('catalog.ts'),'catalog.ts')
  const { componentUpdates,componentUpdateKey }=load(read('component-updates.ts'),'component-updates.ts')
  const { getComponentDocs }=load(read('component-docs.ts'),'component-docs.ts')
  const docs=Object.fromEntries(['zh-CN','en'].map(lang=>[lang,getComponentDocs((zh,en)=>lang==='en'?en:zh)]))
  const components=structuredClone(catalog)
  const updates=structuredClone(componentUpdates).map(c=>({...c,key:componentUpdateKey(c)}))
  const pending=updates.filter(c=>c.version==='unreleased')
  const slugs=new Set(components.map(c=>c.slug))
  unique(components,c=>c.slug,'Duplicate component slug')
  unique(components,c=>c.component,'Duplicate component export')
  unique(updates,c=>c.key,'Duplicate componentUpdateKey')
  for (const c of updates) {
    assert.ok(slugs.has(c.component),'Invalid update component '+c.component)
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(c.date) && new Date(c.date).toISOString().slice(0,10)===c.date,'Invalid date '+c.date)
    for(const pair of [c.title,c.description])assert.ok(pair.length===2&&pair.every(x=>typeof x==='string'&&x.trim()),'Missing bilingual text in '+c.key)
  }
  const page=read('ComponentView.vue')
  const guide=read('ChangelogView.vue')
  assert.match(page,/:key="update\.key"/)
  assert.match(guide,/:key="componentUpdateKey\(change\)"/)
  assert.match(guide,/:key="update\.title\[0\]"/)
  const records=guide.slice(guide.indexOf('const releases ='),guide.indexOf('const updatesByDate ='))
  const timeline=structuredClone(load(records.replaceAll('import.meta.env.SSR','false')+'\nexport { updates }','timeline.ts',{
    catalog:components,componentUpdates:updates,version:pkg.version,
  }).updates)
  // Use actual legacy release groups and historical link/link(s) forms.
  timeline.sort((a,b)=>b.date.localeCompare(a.date))
  unique(timeline,n=>n.date+'/'+n.title[0],'Duplicate timeline title key within one day')
  for(const n of timeline)unique(n.links??(n.link?[n.link]:[]),l=>l.path,'Duplicate link in '+n.title[1])
  const upcoming=timeline.filter(n=>n.groups?.flat().some(c=>c.version==='unreleased'))
  assert.equal(upcoming.length,pending.length ? 1 : 0,'Unexpected upcoming component section count')
  assert.deepEqual(upcoming.flatMap(n=>n.groups.flat()).map(c=>c.key),pending.map(c=>c.key))
  const siteNotes=timeline.filter(n=>!n.groups&&(/待发布/.test(n.title[0])||/Upcoming/i.test(n.title[1])||n.title[0].startsWith('v'+pkg.version+' · ')))
  assert.ok(siteNotes.length && siteNotes.every(n=>n.description?.every(x=>x.trim())&&n.title.every(x=>x.trim())),'Missing site copy for this release')
  const set=read('component-examples.ts').match(/const surfaceExamples\s*=\s*new Set\(\[([\s\S]*?)\]\)/)
  assert.ok(set,'Missing surface example allow-list')
  const surface=new Set(Array.from(set[1].matchAll(/'([^']+)'/g),m=>m[1]))
  const files=readdirSync(join(site,'examples')).filter(n=>n.endsWith('.vue')).map(n=>n.slice(0,-4)).sort()
  const byName=new Map()
  for(const name of files){
    const source=read('examples/'+name+'.vue')
    const file={name,source,surface:surface.has(name)}
    assert.equal(file.surface,/surface:\s*'(hybrid|frosted)'/.test(source),'Surface toolbar mismatch for '+name)
    file.control=['menu','sheet','select'].includes(name)?'quick':name==='swipe-list'?'animatedBackground':undefined
    file.localized=Object.fromEntries(['zh-CN','en'].map(lang=>[lang,expectedCode(file,lang,pkg.name)]))
    if(file.surface) {
      const alt=expectedCode(file,'zh-CN',pkg.name,{surface:'liquid',[file.control]:true})
      assert.notEqual(alt.digest,file.localized['zh-CN'].digest)
      if(file.control)assert.ok(alt.code.includes(file.control+': true'),file.name+' missing setting')
    }
    byName.set(name,file)
  }
  const extras={select:['select-variants','select-uncontrolled'],menu:['menu-sides','menu-variants','menu-toolbar'],slider:['slider-variants','slider-counter']}
  const pages=components.map(c=>{
    const { slug }=c
    assert.ok(byName.has(slug),'Missing primary '+slug)
    const variant=slug+'-variants'
    const names=[slug,...(extras[slug]??[variant]).filter(name=>byName.has(name))]
    const examples=names.map(name=>byName.get(name))
    const changes=updates.filter(x=>x.component===slug).sort((a,b)=>b.date.localeCompare(a.date))
    const headings=Object.fromEntries(['zh-CN','en'].map(lang=>[lang,names.map(name=>{
      if(name===slug)return lang==='en'?'Main preview':'主要预览'
      if(name===variant)return docs[lang][slug].example??null
      const special={'select-uncontrolled':['不绑定 v-model，重置时恢复默认选项','Reset to a default option without v-model'],'menu-sides':['从四个方向展开','Open on any side'],'menu-toolbar':['从按钮组展开','Open from a button group'],'slider-counter':['独立数字滚轮','Standalone number reel']}
      return i18n(special[name],lang)
    })]))
    return {...c,examples,updates:changes,headings}
  })
  const keys=pages.flatMap(p=>p.examples.map(e=>e.name))
  unique(keys,x=>x,'Example shared by unrelated previews')
  assert.deepEqual([...keys].sort(),files,'Some .vue files have no corresponding page')
  assert.ok([...surface].every(n=>byName.has(n)),'Unknown surface example')
  const buckets=Object.groupBy(updates,x=>[x.component,x.date,x.version].join('/'))
  const info={
    package:pkg.name,version:pkg.version,components:pages.length,examples:files.length,
    surfaceExamples:surface.size,controls:pages.flatMap(p=>p.examples.filter(e=>e.control).map(e=>e.name)),
    updates:updates.length,upcoming:pending.length,upcomingComponents:new Set(pending.map(p=>p.component)).size,
    siteNotes:siteNotes.length,entries:timeline.length,keysUnique:true,
    repeatedDates:Object.entries(buckets).filter(([,g])=>g.length>1).map(([id,g])=>({id,count:g.length})),
    countsByPage:pages.map(p=>({slug:p.slug,examples:p.examples.map(e=>e.name),upcoming:p.updates.filter(c=>c.version==='unreleased').length})),
    files:[...byName.values()].map(e=>({name:e.name,source:hash(e.source),surface:e.surface,control:e.control,
      locale:Object.fromEntries(Object.entries(e.localized).map(([lang,{count,digest,bytes}])=>[lang,{translations:count,digest,bytes}]))})),
  }
  return {pkg,pages,updates,pending,timeline,siteNotes,info}
}
