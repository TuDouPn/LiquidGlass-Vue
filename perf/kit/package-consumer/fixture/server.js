import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { getGlassEngine } from '@thegw/liquidglass-vue'
import App from './App.vue'

if (getGlassEngine() !== null) throw Error('Engine must be absent during SSR')
const render = () => renderToString(createSSRApp(App))
const first = await render()
const second = await render()
if (first !== second) throw Error('Non-deterministic server markup across two app instances')
process.stdout.write(first)
