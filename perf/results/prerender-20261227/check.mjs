// Pause only the entry module. This preserves the static HTML, CSS, inline
// language/theme logic, and image loading while excluding Vue from the page.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { launch, openTab, PHONE, DESKTOP, sleep } from '../../lib/cdp.mjs'

const origin = 'http://127.0.0.1:5222'
const browser = await launch()
const results = []
function read() {
  const root = document.querySelector('#app')
  const heading = root.querySelector('h1')
  const api = root.querySelector('#api tbody')
  const rect = heading.getBoundingClientRect()
  return {
    path: location.pathname, route: root.dataset.prerender, title: document.title,
    mounted: root.hasAttribute('data-v-app'),
    language: document.documentElement.lang, dark: document.documentElement.classList.contains('dark'),
    heading: heading.textContent.trim(), visible: heading.checkVisibility({visibilityProperty:true}),
    position: [rect.left,rect.top], headings: root.querySelectorAll('h1').length,
    api: api?.rows.length, links: root.querySelectorAll('.showcase-link').length,
    curtain: !!document.querySelector('.brand-curtain.is-active'),
    disabled: root.querySelectorAll('button:not(:disabled),input:not(:disabled)').length === 0,
  }
}
async function run(path, expected, en, small, reduced=false) {
  const errors = []
  const tab = await openTab(browser,{phone:small ? {...PHONE,dpr:2} : DESKTOP,
    inject:[`localStorage.setItem('liquidglass-vue-language','${en?'en':'zh-CN'}');localStorage.setItem('liquidglass-vue-theme','${small?'dark':'light'}')`]})
  const {send,on,waitFor,evaluate}=tab
  try {
    on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.exception?.description ?? e.exceptionDetails.text))
    on('Runtime.consoleAPICalled', e => {
      if(['warning','error'].includes(e.type)) errors.push(e.args.map(a=>a.value??a.description))
    })
    on('Network.responseReceived', ({response})=>{
      if(response.url.startsWith(origin) && response.status>=400) errors.push(response.url)
    })
    await send('Network.setBlockedURLs',{urls:['*v.akalan.dev*','*api.github.com*','*api.open-meteo.com*']})
    if(reduced) await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
    let pending
    on('Fetch.requestPaused', e=>{pending=e.requestId})
    await send('Fetch.enable',{patterns:[{urlPattern:'*/assets/index-*.js'}]})
    await send('Page.navigate',{url:origin+path})
    await waitFor('document.readyState!=="loading" && document.querySelector("#app[data-prerender] h1")')
    const original = path==='/' && !reduced
    if(original) await sleep(1250) // resume after the lettering has finished drawing
    const before=await evaluate('('+read+')()')
    const fallback=path.includes('#/') || path.includes('agent-orb')
    assert.ok(pending && !before.mounted && before.disabled && before.headings===1)
    assert.equal(before.route,fallback?'/':path.split(/[?#]/)[0])
    assert.equal(before.language,en?'en':'zh-CN')
    assert.equal(before.dark,small)
    assert.equal(before.curtain,original)
    assert.equal(before.visible,!fallback&&!original)
    if(before.route==='/components')assert.equal(before.links,27)
    if(before.route==='/components/button')assert.ok(before.api>0)
    await send('Fetch.continueRequest',{requestId:pending})
    await send('Fetch.disable')
    await waitFor('document.querySelector("#app[data-v-app]:not([data-prerender]) h1")')
    if(before.api)await waitFor('document.querySelector("#api tbody tr")')
    if(original) {
      await waitFor('!document.querySelector(".brand-curtain.is-active") && document.querySelector(".hero-entrance [role=slider]")')
    }
    if(path.endsWith('#api'))await waitFor('Math.abs(document.getElementById("api").getBoundingClientRect().top-86)<3')
    const after=await evaluate('('+read+')()')
    assert.equal(after.heading,expected)
    assert.equal(after.headings,1)
    assert.equal(after.visible,true)
    assert.equal(after.dark,small)
    assert.equal(after.language,before.language)
    if(!fallback) {
      assert.equal(before.heading,after.heading)
      assert.equal(before.title,after.title)
      assert.equal(before.api,after.api)
    }
    assert.deepEqual(errors,[])
    results.push({path,reduced,before,after,errors})
    console.log(path,after.heading,'OK')
  } finally {await tab.close()}
}
try {
  await run('/components/button','玻璃按钮',false,true)
  await run('/components/button?x=1#api','Button',true,false)
  await run('/guide','Installation',true,true)
  await run('/components','组件',false,false)
  await run('/#/guide','Installation',true,true)
  await run('/components/agent-orb','Thinking Orbs',true,false)
  await run('/','LiquidGlass Vue',true,true,true)
  await run('/','LiquidGlass Vue',false,true)
  writeFileSync(new URL('handoff.json',import.meta.url),JSON.stringify(results,null,2)+'\n')
}finally{await browser.close()}
