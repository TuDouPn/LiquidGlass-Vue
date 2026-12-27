// Mount the production components alone. Use the same fixture for both builds.
import {build} from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwind from '@tailwindcss/vite'
import {cpSync,writeFileSync,appendFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
const snapshot=resolve(process.argv[2])
const root=join(snapshot,'perf/fixtures/first-glass')
cpSync('perf/fixtures/first-glass',root,{recursive:true})
writeFileSync(join(root,'Sample.vue'),`<script setup>
import {ref} from 'vue'
import GlassSelect from '../../../src/components/GlassSelect.vue'
import GlassMenu from '../../../src/components/GlassMenu.vue'
const {kind}=defineProps(['kind'])
const value=ref('1')
const entries=Array.from({length:Number(kind.match(/\\d+/)[0])},(_,i)=>({value:String(i+1),label:'City '+(i+1)}))
function pick(v){window.actions.push(v);value.value=v}
</script>
<template>
  <GlassSelect v-if="kind.startsWith('select')" surface="hybrid" :model-value="value" label="City" :options="entries" @update:model-value="pick"/>
  <GlassMenu v-else surface="hybrid" label="City" :items="entries" @select="pick"/>
</template>`)
// The menu's data API accepts an external height constraint for a long list.
appendFileSync(join(root,'style.css'),'\n[data-glass-popup] > [data-glass-list]{max-height:288px;overflow-y:auto} [data-glass-list] [role=menuitem]{flex-shrink:0}\n')
await build({root,configFile:false,publicDir:false,plugins:[vue(),tailwind()],build:{outDir:join(snapshot,'fixture'),emptyOutDir:false}})
