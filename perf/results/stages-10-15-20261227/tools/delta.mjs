// Store ordinary reviewable patches for experimental inputs without a git tag.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdirSync, writeFileSync} from 'node:fs'
import {dirname} from 'node:path'
import {gzipSync} from 'node:zlib'
const [before,after,out,...files]=process.argv.slice(2)
assert.ok(out&&files.length)
const root=dir=>dir==='.'?'':dir.replace(/\/$/,'')+'/'
const a=root(before), b=root(after)
const exact=out.endsWith('.gz')
let patch=''
for (const file of files) {
  const r=spawnSync('git',['-c','core.autocrlf=false','-c','core.quotepath=false','diff','--no-index',...(exact?[]:['--ignore-cr-at-eol']),'--binary','--',a+file,b+file],{encoding:'utf8',windowsHide:true,maxBuffer:32<<20})
  assert.ok([0,1].includes(r.status),r.stderr)
  let text=r.stdout
  for(const prefix of [a,b])if(prefix)for(const side of ['a/','b/']){
    text=text.replaceAll(side+prefix+file,side+file)
  }
  patch+=text
}
assert.ok(patch.length)
mkdirSync(dirname(out),{recursive:true})
writeFileSync(out,exact?gzipSync(patch):patch)
console.log(out,Buffer.byteLength(patch),'bytes')
