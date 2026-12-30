import {mkdirSync,readFileSync,writeFileSync,cpSync} from 'node:fs'
import {execFileSync as run} from 'node:child_process'
import assert from 'node:assert/strict'
const out='perf/out/trio-1229', root=out+'/cross/'
const read=f=>readFileSync(f,'utf8')
const patch=(file,a,b)=>{const s=read(root+file);assert.ok(s.includes(a),a);writeFileSync(root+file,s.replace(a,b))}
assert.equal(run('git',['-C',out+'/NegarHoldings','rev-parse','HEAD'],{encoding:'utf8'}).trim(),'35432195b81536bf9498770d2377032d13c5c646')
mkdirSync(out+'/current',{recursive:true})
run('bash',['-c','git archive 662ef157201ac259fbabfca811cb1032f00c3f32 src/components | tar -x -C '+out+'/current'])
writeFileSync(out+'/generate.mjs',read('perf/results/vue-407-20261228/prepare.mjs').replaceAll('perf/out/dec28',out).replace("out + '/react'","out + '/bilalgursen'"))
run(process.execPath,[out+'/generate.mjs'])
cpSync(out+'/NegarHoldings/src/components/liquid-glass',root+'negar',{recursive:true})
patch('page.css','@source "../current','@source "./negar";\n@source "../current')
patch('build.mjs',"['c','b']","['a','b','c']")
patch('build.mjs',"'a.tsx':'b.js'","'a.tsx':side==='a'?'negar.js':'b.js'")
writeFileSync(root+'negar.js',read(root+'b.js').replace('./App.vue','./Negar.vue'))
writeFileSync(root+'Negar.vue',read(root+'App.vue').replace(/import GlassSlider[\s\S]*?const v=/,`import { RangeSlider as GlassSlider, Switch as GlassSwitch, Checkbox as GlassCheckbox, GlassTabs, GlassSelect, GlassButton, GlassBadge, GlassCard, GlassTabBar, sweepPage, gatherPage } from './negar/index'
const v=`).replace('text="New"','label="New"').replaceAll('label="Period"','aria-label="Period"').replace(' inline style=', ' style='))
patch('bench.mjs','{b:5232,c:5233}', '{a:5231,b:5232,c:5233}')
patch('bench.mjs',"i%2?'bc':'cb'", "process.env.SIDE||['abc','cba','bac','cab'][i]")
patch('bench.mjs',"if(existsSync(file))throw Error('Use fresh output folder: '+file)","if(existsSync(file))continue")
patch('bench.mjs',"const browser=await launch", "if(group.every(n=>existsSync(dir+n+'-'+i+side+'.json')))continue\n  const browser=await launch")
patch('bench.mjs','return {feedback:window.feedback',`return {capabilities:{coarse:matchMedia('(pointer: coarse)').matches,parallel:!!document.createElement('canvas').getContext('webgl2')?.getExtension('KHR_parallel_shader_compile')},feedback:window.feedback`)
const bench=read(root+'bench.mjs')
writeFileSync(root+'timers.mjs',bench.replace('import {launch,sample}',"import {GPU_PROBE} from '../../../kit/gpu.mjs'\nimport {launch,sample}").replace('inject:[state.toString()]','inject:[state.toString(),GPU_PROBE]').replace('return {capabilities:', 'return {queries:window.__gpu.dump(),capabilities:'))
writeFileSync(root+'last.mjs',bench.replace('let steps=pageOf(base).steps', 'let steps=pageOf(base).steps.map(([action,target,...rest])=>[action,{...target,nth:7},...rest])').replace("const canvas = document.querySelector('main canvas')","const canvas = document.querySelectorAll('main canvas')[7]"))
