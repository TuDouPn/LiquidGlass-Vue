import {readFileSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
const previous='perf/results/slider-407-20261228'
const root='perf/out/slider28/cross/'
execFileSync(process.execPath,[previous+'/prepare.mjs'],{stdio:'inherit'})
const script=readFileSync(root+'bench.mjs','utf8')
writeFileSync(root+'last.mjs',script
  .replace('let steps=pageOf(base).steps', 'let steps=pageOf(base).steps.map(([action,target,...rest])=>[action,{...target,nth:7},...rest])')
  .replace("const canvas = document.querySelector('main canvas')","const canvas = document.querySelectorAll('main canvas')[7]"))
