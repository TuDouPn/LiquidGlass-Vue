import { cpSync,readFileSync,writeFileSync } from 'node:fs'
import { join,resolve } from 'node:path'
import { spawn } from 'node:child_process'
import { build,preview } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwind from '@tailwindcss/vite'
import assert from 'node:assert/strict'
const servers=[]
try{
  for(const [i,dir] of process.argv.slice(2).entries()){
    const root=resolve(dir,'perf/fixtures/controls')
    cpSync('perf/fixtures/controls',root,{recursive:true})
    const path=join(root,'main.js')
    writeFileSync(path,readFileSync(path,'utf8').replace('const values = Array','const values = window.controls = Array').replace('key: index,',"key: index, color: index%2 ? '#9389DD' : '#267CDD',"))
    const config={root,configFile:false,publicDir:false,logLevel:'error',build:{outDir:resolve(dir,'groups-dist')}}
    await build({...config,plugins:[vue(),tailwind()]})
    servers.push(await preview({...config,preview:{host:'127.0.0.1',port:5281+i,strictPort:true}}))
  }
  const job=spawn(process.execPath,[join(import.meta.dirname,'groups.mjs')],{stdio:'inherit',windowsHide:true})
  assert.equal(await new Promise(ok=>job.on('exit',ok)),0)
}finally{for(const server of servers)await server.close()}
