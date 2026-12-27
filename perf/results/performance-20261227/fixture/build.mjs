import { build } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwind from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
import { writeFileSync } from 'node:fs'
const root=fileURLToPath(new URL('.',import.meta.url))
for(const side of process.argv.slice(2)){
  writeFileSync(root+'index.html',`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="data:,"><body><main></main><script type="module" src="/${side==='c'?'a.tsx':'b.js'}"></script></body></html>`)
  await build({root,configFile:false,resolve:{alias:{'@glass': fileURLToPath(new URL('../'+(side==='f'?'release':side==='e'?'accepted':side==='d'?'final':side==='b'?'after':'before')+'/src/components',import.meta.url)).replaceAll('\\','/')}},publicDir:false,esbuild:{jsx:'automatic'},plugins:[vue(),tailwind()],build:{outDir:'dist-'+side,emptyOutDir:true}})
}
