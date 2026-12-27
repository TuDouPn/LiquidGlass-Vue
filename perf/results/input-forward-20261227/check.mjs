// After npm run build, exercise the built library and the public email example.
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { build, preview } from 'vite'
import { GlassInput } from '../../../dist-lib/liquidglass-vue.js'
import { launch, openTab, DESKTOP, PHONE } from '../../lib/cdp.mjs'

const html = await renderToString(createSSRApp({
  render: () => h(GlassInput, {
    label: 'Email', id: 'mail', modelValue: 'abc', value: 'ignored', readonly: true, 'aria-label': 'Mail',
    maxlength: 7, inputmode: 'email', autocomplete: 'email', 'data-probe': 'native',
  }),
}))
const input = html.match(/<input\b[^>]*>/)[0]
for (const attr of ['id="mail"', 'value="abc"', ' readonly', 'autocomplete="email"', 'inputmode="email"',
  'maxlength="7"', 'aria-label="Mail"', 'data-probe="native"']) assert.ok(input.includes(attr), attr)
assert.match(html, /<label\b[^>]*for="mail"/)
console.log('SSR: custom ID, label, native attributes and controlled value OK')

const outDir = mkdtempSync(join(tmpdir(), 'glass-input-'))
const config = { root: import.meta.dirname, configFile: false, logLevel: 'error', build: { outDir } }
let server, browser
try {
  await build(config)
  server = await preview({ ...config, preview: { host: '127.0.0.1', port: 0 } })
  browser = await launch()
  const errors = []
  async function open(mobile) {
    const tab = await openTab(browser, {
      phone: mobile ? { ...PHONE, dpr: 2 } : DESKTOP,
      inject: mobile ? ["localStorage.setItem('liquidglass-vue-language','zh-CN'); localStorage.setItem('liquidglass-vue-theme','dark')"] : [],
    })
    tab.on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.exception?.description ?? e.exceptionDetails.text))
    tab.on('Runtime.consoleAPICalled', e => {
      if (['warning','error'].includes(e.type)) errors.push(e.args.map(a => a.value ?? a.description))
    })
    await tab.send('Network.setBlockedURLs', { urls: ['*v.akalan.dev*', '*api.github.com*'] })
    return tab
  }
  const tab = await open(false)
  await tab.goto(server.resolvedUrls.local[0])
  const { evaluate, send, waitFor } = tab
  await waitFor('window.field && window.clearButton')
  assert.ok(await evaluate(`field.id === "nick" && field.labels[0].htmlFor === field.id &&
    field.getAttribute("aria-describedby").split(" ").includes("hint") &&
    field.classList.contains("inner") && !field.classList.contains("wide") && !!field.closest(".wide") &&
    document.querySelectorAll("[data-probe]").length === 1 && field.value === ""`))
  await evaluate('field.focus()')
  await send('Input.insertText', {text: 'abcdefghi'})
  await waitFor('state.value === "abcdef"')
  await evaluate('field.blur()')
  const first = await evaluate('events.slice()')
  for (const type of ['input','focus','change','blur','model']) {
    const matches = first.filter(e => e[0] === type)
    assert.equal(matches.length, 1, JSON.stringify(first))
    if (type !== 'model') assert.equal(matches[0][1], 'INPUT')
  }
  assert.equal(await evaluate("new FormData(field.form).get('username')"),'abcdef')
  await evaluate('state.readonly=true')
  await waitFor('field.readOnly && clearButton.tabIndex === -1')
  await evaluate('state.readonly=false;state.disabled=true')
  await waitFor('field.disabled && clearButton.tabIndex === -1')
  assert.equal(await evaluate("new FormData(field.form).has('username')"), false)
  await evaluate('state.disabled=false;state.limit=0;state.id="renamed"')
  await waitFor('field.id==="renamed" && field.labels[0].htmlFor==="renamed" && !field.hasAttribute("maxlength")')
  await evaluate('events.length=0;clearButton.click()')
  await waitFor('state.value==="" && field.value==="" && document.activeElement===field')
  assert.deepEqual(await evaluate('events.filter(e=>e[0]==="model")'), [['model','']])
  assert.equal(await evaluate('field.checkValidity()'), false)
  assert.equal(await evaluate('events.filter(e=>e[0]==="invalid").length'), 1)
  await evaluate('state.listen=false; events.length=0')
  await send('Input.insertText',{text:'12'})
  await waitFor('state.value==="12"')
  assert.ok(await evaluate('field.validity.patternMismatch && events.every(e=>e[0]==="model")'))
  await evaluate('state.listen=true;state.value=""')
  await waitFor('field.value===""')
  await evaluate('events.length=0')
  await send('Input.imeSetComposition', {text:'拼', selectionStart:1, selectionEnd:1})
  await send('Input.insertText', {text:'拼音'})
  await waitFor('field.value==="拼音" && state.value===field.value')
  for (const type of ['compositionstart','compositionend']) {
    assert.equal(await evaluate('events.filter(e=>e[0]==="'+type+'").length'), 1)
  }
  assert.deepEqual(errors, [])
  await tab.close()
  console.log('Library: event counts, dynamic bindings, form, readonly, disabled, clear, focus and IME OK')

  for (const mobile of [false, true]) {
    const page = await open(mobile)
    await page.goto((process.argv[2] || 'http://127.0.0.1:5222') + '/components/input')
    await page.waitFor('document.querySelector(".docs-primary input[type=email]")')
    await page.evaluate('window.email=document.querySelector(".docs-primary input[type=email]");email.scrollIntoView({block:"center",behavior:"instant"})')
    assert.equal(await page.evaluate('document.documentElement.lang'), mobile ? 'zh-CN' : 'en')
    assert.equal(await page.evaluate('document.documentElement.classList.contains("dark")'),mobile)
    assert.ok(await page.evaluate('email.autocomplete==="email" && email.inputMode==="email" && email.maxLength===254 && email.labels.length===1'))
    if (mobile) {
      const [x,y] = await page.evaluate('(()=>{const r=email.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()')
      await page.touch('touchStart',x,y)
      await page.touch('touchEnd')
    } else await page.evaluate('email.labels[0].click()')
    await page.waitFor('document.activeElement===email')
    await page.send('Input.insertText', { text:'me@example.com' })
    await page.evaluate('email.form.requestSubmit()')
    await page.waitFor('email.form.querySelector("[role=status]")')
    await page.evaluate('email.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",isComposing:true,bubbles:true}))')
    assert.equal(await page.evaluate('email.value'),'me@example.com')
    for (const type of ['rawKeyDown','keyUp']) await page.send('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27})
    await page.waitFor('email.value==="" && !email.form.querySelector("[role=status]")')
    await page.waitFor('document.querySelector("#api")?.innerText.includes("inputmode")')
    assert.deepEqual(errors, [])
    await page.close()
    console.log(mobile ? 'Mobile ZH dark touch' : 'Desktop EN light keyboard', 'email, submit, Escape and docs OK')
  }
} finally {
  await browser?.close()
  await server?.close()
  rmSync(outDir, { recursive:true, force:true })
}
