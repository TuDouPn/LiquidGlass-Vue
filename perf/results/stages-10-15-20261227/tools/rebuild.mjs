// Check that a build from the archived product inputs needs no checkout files
// or hoisted dependencies. Never reuse an existing node_modules or dist.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, relative, resolve, sep } from 'node:path'
const [input, dest] = process.argv.slice(2)
assert.ok(input && dest && !existsSync(dest),'Expected source directory and unused JSON path')
const npm = [process.env.npm_execpath, join(dirname(process.execPath),'node_modules/npm/bin/npm-cli.js'),
  join(dirname(process.execPath),'../lib/node_modules/npm/bin/npm-cli.js')].find(x=>x && x.endsWith('npm-cli.js') && existsSync(x))
assert.ok(npm)
const tree=realpathSync(input)
const read=file=>JSON.parse(readFileSync(join(import.meta.dirname,'../15',file+'.json')))
const {inputs,checks}=read('sources')
const artifacts=read('artifacts')
const info = data=>[data.length,createHash('sha256').update(data).digest('hex')]
const temp=realpathSync(tmpdir())
const workspace=realpathSync(resolve(import.meta.dirname,'../../../..'))
assert.ok(!temp.toLowerCase().startsWith(workspace.toLowerCase()+sep) && temp!==workspace)
const root=mkdtempSync(join(temp,'vue-product-'))
const result={node:process.version,source:checks.final.sha256,inputs:Object.keys(inputs).length,steps:[],ok:false}
function run(args){
  const op=spawnSync(process.execPath,[npm,...args],{cwd:root,windowsHide:true,encoding:'utf8',maxBuffer:12<<20,
    env:{...process.env,NODE_PATH:'',NODE_OPTIONS:'',NODE_ENV:'production',CI:'true'}})
  result.steps.push({args,exit:op.status})
  if(op.status!==0){
    console.error(((op.stdout||'')+'\n'+(op.stderr||'')).slice(-1800))
    throw Error(args[0]+' failed')
  }
  return op.stdout
}
function check(dir,expected){
  const dirPath=join(root,dir),actual={}
  for(const item of readdirSync(dirPath,{recursive:true,withFileTypes:true})){
    if(!item.isFile())continue
    const f=join(item.parentPath,item.name)
    actual[relative(dirPath,f).replaceAll('\\','/')]=info(readFileSync(f))
  }
  const differs=Object.keys(expected).filter(f=>expected[f][1]!==actual[f]?.[1])
  const extras=Object.keys(actual).filter(f=>!expected[f])
  return {count:Object.keys(actual).length,matched:Object.keys(expected).length-differs.length,
    differentOrMissing:differs,extra:extras,equal:!differs.length&&!extras.length}
}
try {
  for(const [key,sum] of Object.entries(inputs)){
    const src=resolve(tree,key),out=resolve(root,key)
    assert.ok(src.startsWith(tree+sep)&&out.startsWith(root+sep)&&!lstatSync(src).isSymbolicLink())
    const data=readFileSync(src)
    assert.deepEqual(info(data),sum,key)
    mkdirSync(dirname(out),{recursive:true})
    writeFileSync(out,data)
  }
  run(['ci','--ignore-scripts','--include=dev','--prefer-offline','--no-fund','--no-audit'])
  run(['run','build'])
  result.site=check('dist',artifacts.dist)
  result.library=check('dist-lib',artifacts.library)
  const [pkg]=JSON.parse(run(['pack','--json','--ignore-scripts','--no-audit','--no-fund']))
  const original=read('final-pack/checks').tarball
  result.package={bytes:pkg.size,files:pkg.entryCount,integrity:pkg.integrity,equal:pkg.integrity===original.integrity}
  result.ok=result.site.equal&&result.library.equal&&result.package.equal
} finally {
  assert.ok(dirname(root)===temp && /^vue-product-[a-zA-Z0-9]{6}$/.test(basename(root)))
  assert.ok(!lstatSync(root).isSymbolicLink() && realpathSync(root)===root)
  rmSync(root,{recursive:true,force:true,maxRetries:4,retryDelay:150})
  mkdirSync(dirname(dest),{recursive:true})
  writeFileSync(dest,JSON.stringify(result,null,2)+'\n')
  console.log('Repeat build',result.site?.matched,result.library?.matched,result.package?.equal)
}
assert.ok(result.ok,'See build differences in '+dest)
