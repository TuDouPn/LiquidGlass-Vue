// Validate the measured samples offline. Optional arguments: the original
// baseline, first candidate, second candidate and final build directories.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { join } from 'node:path'
import { compare } from '../../kit/stats.mjs'

const read = file => JSON.parse(readFileSync(new URL(file+'.json', import.meta.url), 'utf8'))
function inventory(dir) {
  const entries = readdirSync(dir,{recursive:true}).filter(x=>x.endsWith('.html')).sort()
  return Object.fromEntries(entries.map(name=>{
    const data=readFileSync(join(dir,name))
    return [name.replaceAll('\\','/'),{bytes:data.length,gzip:gzipSync(data).length,hash:createHash('sha256').update(data).digest('hex')}]
  }))
}
if (process.argv.length===6) {
  const [a,initial,layout,final]=process.argv.slice(2).map(inventory)
  writeFileSync(new URL('html.json',import.meta.url),JSON.stringify({a,initial,layout,final},null,2)+'\n')
}
const html=read('html')
const builds=read('final/builds')
for (const stage of ['initial','layout','final']) {
  const version=read(stage+'/builds')
  assert.deepEqual(version.a,builds.a)
  assert.equal(version.b['index.html'][1],html[stage]['index.html'].hash)
  for(const [file,hash] of Object.entries(version.b)) if(file!=='index.html') assert.deepEqual(builds.b[file],hash)
}
assert.equal(Object.keys(html.final).length,35)
const changed=Object.keys(html.final).filter(f=>html.final[f].hash!==html.initial[f].hash)
assert.deepEqual(changed.sort(),['components.html','index.html','playground.html'])
assert.deepEqual(Object.keys(html.final).filter(f=>html.final[f].hash!==html.layout[f].hash),['index.html'])
for(const [page,file] of Object.entries({home:'index.html',components:'components.html',button:'components/button.html',guide:'guide.html'})){
  for(const stage of page==='home'?['initial','layout','final']:changed.includes(file)?['initial','final']:['final']){
    const {rows,comparison}=read(stage+'/'+page)
    assert.equal(rows.length,8)
    assert.equal(rows.map(r=>r.side).join(''),'abbaabba')
    for(const [i,r] of rows.entries()){
      const asset=r.side==='a'?html.a['index.html']:html[stage][file]
      assert.equal(r.round,Math.floor(i/2))
      assert.equal(r.prerender,r.side==='b')
      assert.equal(r.metrics.htmlBytes,asset.gzip)
      assert.equal(r.metrics.htmlDecoded,asset.bytes)
      assert.equal(r.cpu,6)
      assert.deepEqual(r.viewport,[393,780,2])
      assert.ok(r.verification.ok && r.gl.every(e=>!e) && !r.errors.length && !r.hidden)
      assert.equal(r.lang,'zh-CN')
      assert.equal(r.title,rows[0].title)
    }
    const side=s=>rows.filter(r=>r.side===s).map(r=>r.metrics)
    const result=compare(side('a'),side('b'))
    for(const key of ['titleVisible','titlePaint'])if(result[key]?.n!==4)result[key]={verdict:'unavailable'}
    assert.deepEqual(result,comparison)
    console.log(stage,page,rows.length,'valid',Object.entries(result).map(([k,v])=>[k,v.a,v.b,v.verdict]))
  }
}

// Check the saved browser results without needing the temporary PNG folders.
const handoff = read('handoff')
assert.equal(handoff.length, 8)
for (const { before, after, errors } of handoff) {
  assert.deepEqual(errors, [])
  assert.ok(!before.mounted && before.disabled && after.mounted && after.visible)
  assert.equal(before.language, after.language)
  assert.equal(before.dark, after.dark)
  if (before.route === '/components/button') assert.equal(before.api, after.api)
  if (before.route === '/components') assert.equal(before.links, 27)
}
const geometry = read('geometry').final
assert.equal(geometry.length, 4)
for (const {before, after} of geometry) {
  const title = rows => rows.find(row => row[0] === '#hero-title').slice(1, 3)
  assert.deepEqual(title(before), title(after))
}

for (const prefix of ['frames/', 'frames/cpu/']) {
  assert.deepEqual(read(prefix + 'builds'), builds)
  const cpu = prefix === 'frames/cpu/'
  const recording = (side, page, count) => {
    const data = read(prefix + side + '-' + page + '@2x')
    assert.equal(data.page, page)
    assert.equal(data.cpuRaster, cpu)
    assert.equal(data.dpr, 2)
    assert.ok(data.verification.ok && !data.late && !data.problems.length)
    assert.equal(data.frames.length, count)
    return data.frames
  }
  let different = 0
  const unmatched = []
  for (const [page, count] of Object.entries(cpu ? {home:21} : {home:21, components:23, button:25})) {
    const a = recording('a', page, count)
    const b = recording('b', page, count)
    const a2 = cpu ? a : recording('a2', page, count)
    if (!cpu && page === 'home') recording('b2', page, count)
    for (const [i, frame] of b.entries()) {
      const refs = [a[i], a2[i]]
      const sameCanvas = ref => JSON.stringify(ref.canvases) === JSON.stringify(frame.canvases)
      if (!sameCanvas(a[i]) || a[i].png !== frame.png) different++
      assert.ok(refs.some(sameCanvas), page + ' canvas ' + i)
      if (!refs.some(ref => ref.png === frame.png)) unmatched.push([page, i])
    }
  }
  assert.equal(different, read(prefix + 'strict').different)
  // Whole PNG hashes and pixel comparisons have different rules. The latter
  // exclude pixels where the two baseline recordings already disagree.
  assert.deepEqual(unmatched, cpu ? [] : [['home', 13], ['button', 6]])
  if (!cpu) {
    const pixels = read('frames/a2-multi')
    assert.deepEqual(pixels.details.map(d => [d.name, d.f]), [['home@2x', 13]])
    assert.equal(pixels.pages.find(p => p.name === 'button@2x').motion.noise, 9360)
  }
  console.log(prefix, different, 'strict frame differences')
}
