// Repeat the loading experiment with an actual label for every control.
import {mkdirSync,copyFileSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {build} from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwind from '@tailwindcss/vite'
import assert from 'node:assert/strict'
for(const folder of process.argv.slice(2)){
 const root=resolve(folder,'perf/fixtures/labelled')
 mkdirSync(root,{recursive:true})
 for(const f of ['index.html','style.css'])copyFileSync('perf/fixtures/controls/'+f,join(root,f))
 const source=readFileSync('perf/fixtures/controls/main.js','utf8')
 const page=source.replace("label: count === 1 ? 'Control' : ''","label: 'Level '+(index+1)")
 assert.notEqual(page,source)
 writeFileSync(join(root,'main.js'),page)
 await build({root,configFile:false,publicDir:false,logLevel:'error',plugins:[vue(),tailwind()],build:{outDir:resolve(folder,'labelled')}})
}
