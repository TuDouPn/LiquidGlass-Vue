// Use the repository's recorder and clock. Keep the new scenario local to this report.
import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
const [scratch,out,which='ab']=process.argv.slice(2)
const recorder=join(scratch,'record.mjs')
const scenario=`
  page.frameSteps=[
    ['tap',{sel:'button[type=submit]'}],['wait',460],['focus',{sel:'input[type=email]'}],
    ['type','me'],['wait',240],['tap',{sel:'button[type=submit]'}],['wait',340],
    ['focus',{sel:'input[type=email]'}],['type','@a.co'],['wait',300],
    ['tap',{sel:'button[type=submit]'}],
  ]
  page.frameAfter=540
  page.verify=stage=>{
    const input=stage.querySelector('input[type=email]')
    return {ok:input.value==='me@a.co' && !input.ariaInvalid && !!input.form.querySelector('[role=status]') &&
      window.testPills.includes('Enter your email') && window.testPills.includes('Check the email format'),messages:window.testPills}
  }
`
const source=readFileSync('perf/kit/frames.mjs','utf8').replaceAll('\r\n','\n')
  .replaceAll("from '../","from '../../")
  .replace("from './pages.mjs'","from '../../kit/pages.mjs'")
  .replace('for (const page of pages) {\n  for (const dpr of dprs) {','for (const page of pages) {\n'+scenario+'  for (const dpr of dprs) {')
  .replace('const startPath =',`await tab.evaluate(\`window.testPills=[];const tray=document.querySelector('.docs-primary .glass-input-field').lastElementChild
    new MutationObserver(()=>{const text=tray.querySelector('span:last-child')?.textContent;if(text&&text!==testPills.at(-1))testPills.push(text)}).observe(tray,{childList:true,subtree:true,characterData:true});true\`)
    const startPath =`)
assert.ok(source.includes('page.frameAfter=540'))
writeFileSync(recorder,source)
function run(args){
  const p=spawn(process.execPath,args,{stdio:'inherit',windowsHide:true})
  return new Promise((ok,no)=>p.once('error',no).once('close',ok))
}
mkdirSync(out,{recursive:true})
for(const side of which){
  const folder=join(scratch,'frames',side)
  const args=[recorder,'--url','http://127.0.0.1:'+(side==='a'?5221:5222),'--dir',folder,'--dpr','2','--wait-shaders','--clock-idle','--pages','input']
  if(await run(args))assert.equal(await run(args),0)
  const path=join(folder,'input@2x/frames.json')
  const record=JSON.parse(readFileSync(path))
  assert.ok(record.verification.ok&&!record.problems.length&&!record.late)
  copyFileSync(path,join(out,side+'.json'))
}
const status=await run(['perf/kit/pixels.mjs',join(scratch,'frames/a'),join(scratch,'frames/b'),'--details','--json',join(out,'strict.json')])
const result=JSON.parse(readFileSync(join(out,'strict.json')))
assert.equal(status,result.different?1:0)
const [a,b]=['a','b'].map(side=>JSON.parse(readFileSync(join(out,side+'.json'))).frames)
assert.equal(a.length,b.length)
const compare=a.map((f,i)=>{
  const candidate=b[i]
  // The offscreen username demo owns two never-painted canvases in the baseline.
  // Never discount a populated canvas or any change to the email preview.
  const left=f.canvases.slice(),right=candidate.canvases.slice()
  const changes=left.map((v,j)=>v===right[j]?null:j).filter(v=>v!=null)
  const skipped=left.length-right.length
  assert.ok(skipped>=0 && left.slice(right.length).every(x=>x==='0'))
  return {frame:i,skipped,changed:changes.filter(j=>j<right.length),screenshot:f.png!==candidate.png}
})
writeFileSync(join(out,'visible.json'),JSON.stringify(compare,null,2)+'\n')
console.log('frames',a.length,'screenshots',compare.filter(x=>x.screenshot).length,'active canvases',compare.filter(x=>x.changed.length).length)
