import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
const read=p=>JSON.parse(readFileSync(new URL(p+'.json',import.meta.url)))
const a=read('frames/a'),a2=read('final-frames/a2')
const build=read('frames/builds').a
for(const [variant,folder] of [['c','frames'],['d','final-frames'],['e','e-frames'],['f','f-frames'],['g','g-frames']]){
  const candidate=read(folder+'/b')
  for(const rec of [a,a2,candidate]){
    assert.equal(rec.startPath,'/components/input')
    assert.equal(rec.frames.length,173)
    assert.ok(!rec.problems.length && !rec.late && rec.verification.ok)
  }
  assert.deepEqual(read(folder+'/builds').a,build)
  if(variant!=='f')assert.deepEqual(read(folder+'/builds'),read(variant+'/builds'))
  const screenshots=[],glass=[],both=[]
  for(const f of candidate.frames){
    const refs=[a.frames[f.f],a2.frames[f.f]]
    const match=ref=>{
      assert.deepEqual(ref.canvases.slice(f.canvases.length),['0','0'])
      return f.canvases.every((value,i)=>value===ref.canvases[i])
    }
    if(!refs.some(ref=>ref.png===f.png))screenshots.push(f.f)
    if(!refs.some(match))glass.push(f.f)
    if(!refs.some(ref=>ref.png===f.png&&match(ref)))both.push(f.f)
  }
  const result={screenshots,glass,both}
  console.log(variant,'unmatched against both references',screenshots.length,glass.length,both.length)
  writeFileSync(new URL(folder+'/unmatched.json',import.meta.url),JSON.stringify(result,null,2)+'\n')
}
