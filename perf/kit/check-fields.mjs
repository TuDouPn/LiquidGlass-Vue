// Real SDK controls and accessible names, including changes after mount.
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build, preview } from 'vite'
import tailwind from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { DESKTOP, PHONE, launch, openTab, sleep } from '../lib/cdp.mjs'

async function check(browser, url, phone) {
  const tab = await openTab(browser, { phone })
  const { send, evaluate, waitFor } = tab
  const errors = []
  tab.on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.text))
  tab.on('Runtime.consoleAPICalled', e => { if (e.type === 'error') errors.push(e.args[0].value) })
  await tab.goto(url)
  await waitFor("!!document.querySelector('[data-slot=select-trigger]')")
  const update = async patch => {
    await evaluate('Object.assign(fields,' + JSON.stringify(patch) + '); true')
    await sleep(80)
  }
  const trigger = "document.querySelector('[data-slot=select-trigger]')"
  for (const [label, value, compact, ariaLabel, name, height] of [
    ['', null, false, null, 'Choose city', 48],
    ['   ', 'sh', false, null, 'Choose city', 48],
    [null, 'bj', false, 'Destination', 'Destination', 48],
    ['City', 'sh', false, null, 'City', 76],
    ['City', 'bj', true, null, 'City', 48],
    ['', 'bj', false, null, 'Choose city', 48],
  ]) {
    await update({ label, value, compact, ariaLabel })
    assert.equal(await evaluate(trigger + '.parentElement.offsetHeight'), height)
    const tree = await send('Accessibility.getFullAXTree')
    assert.equal(tree.nodes.find(n => n.role?.value === 'combobox')?.name?.value, name)
  }
  const box = "document.querySelector('.search-input').closest('[data-glass-host]')"
  await update({ label: '', value: null })
  for (const [size, height, row, result, pitch] of [['sm', 36, 32, 36, 42], ['md', 48, 40, 44, 56], ['lg', 56, 44, 48, 66]]) {
    await update({ size })
    await waitFor(box + '.offsetHeight===' + height, 4000)
    assert.equal(await evaluate(trigger + '.offsetHeight'), height)
    await evaluate(trigger + '.click()')
    await waitFor("document.querySelector('[role=option]')?.offsetHeight===" + row)
    await evaluate("document.querySelectorAll('[role=option]')[1].click()")
    await waitFor("fields.value==='bj' && " + trigger + ".getAttribute('aria-expanded')==='false'")
    await update({ value: null })
    await evaluate("document.querySelector('.search-input').focus()")
    await waitFor("!!" + box + ".querySelector('[data-glass-drop][tabindex=\"0\"]')")
    assert.deepEqual(await evaluate(`[...${box}.querySelectorAll('[data-glass-drop]')].map(e=>[e.offsetWidth,parseFloat(e.style.right)])`),
      [[height, pitch], [height, 0]])
    await update({ query: 'Sh' })
    await waitFor(box + ".querySelector('[role=option]')?.offsetHeight===" + result, 5000)
    await waitFor(box + '.offsetHeight>' + (height + result))
    await update({ query: '' })
    await waitFor(box + '.offsetHeight===' + height, 5000)
  }
  const enter = async () => {
    for (const type of ['rawKeyDown', 'keyUp']) {
      await send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
    }
  }
  await update({ remote: true, query: 'Sh' })
  await evaluate("document.querySelector('.search-input').focus(); reply()")
  await waitFor(box + ".querySelector('[role=option]')?.textContent.includes('Shanghai')")
  await update({ query: 'Be' })
  await enter()
  assert.deepEqual(await evaluate('[fields.query, fields.selected]'), ['Be', ''], 'Enter must not commit a previous query')
  assert.equal(await evaluate(box + ".querySelectorAll('[role=option]').length"), 0)
  await evaluate('reply()')
  await waitFor(box + ".querySelector('[role=option]')?.textContent.includes('Beijing')")
  await enter()
  await waitFor("fields.selected==='bj' && fields.query===''")
  console.log(phone.width, 'Async search ignores stale results and selects the current response OK')
  await update({ search: true, remote: false })
  await evaluate(trigger + '.click()')
  await waitFor("document.querySelector('[data-glass-popup] input')?.offsetHeight===44")
  await update({ size: 'sm' })
  await waitFor("document.querySelector('[data-glass-popup] input')?.offsetHeight===36")
  assert.ok(await evaluate("!!document.querySelector('[data-slot=select-group-label]')"))
  await waitFor("document.querySelector('[data-glass-popup] canvas')?.width > 1")
  await evaluate("window.panelCanvas = document.querySelector('[data-glass-popup] canvas'); true")
  await evaluate("document.querySelector('[role=option]').click()")
  await waitFor("fields.value==='sh'")
  // An attached but hidden menu should shed the private drawing surface
  // after the offscreen grace period and draw again on the next opening.
  await waitFor('!panelCanvas.isConnected || (panelCanvas.width === 0 && panelCanvas.height === 0)', 6500)
  await evaluate(trigger + '.click()')
  await waitFor("document.querySelector('[data-glass-popup] canvas')?.width > 1")
  await evaluate("document.querySelectorAll('[role=option]')[1].click()")
  await waitFor("fields.value==='bj'")
  console.log(phone.width, 'Trigger, rows, search, resizing, closing and reopening after release OK')

  await send('DOM.enable')
  await send('CSS.enable')
  const { root } = await send('DOM.getDocument')
  const force = async active => {
    const { nodeId } = await send('DOM.querySelector', { nodeId: root.nodeId, selector: '.glass-input-native' })
    await send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: active ? ['autofill'] : [] })
  }
  const field = "document.querySelector('[data-glass-input]')"
  const fill = `getComputedStyle(${field},'::after')`
  await waitFor(field + ".hasAttribute('data-glass-ready')")
  await force(true)
  await waitFor(fill + ".content!=='none'", 3000)
  assert.equal(await evaluate(fill + '.right'), '50px')
  assert.equal(await evaluate(fill + '.pointerEvents'), 'none')
  await update({ email: 'invalid' })
  assert.equal(await evaluate(fill + '.content'), 'none')
  await update({ email: 'test@example.com', material: 'tinted' })
  await waitFor(field + ".dataset.glassTone==='dark'", 4000)
  await force(true)
  await waitFor(fill + ".content!=='none'", 3000)
  assert.equal(await evaluate("getComputedStyle(document.querySelector('.glass-input-native')).colorScheme"), 'dark')
  await send('Emulation.setEmulatedMedia', { features: [{name:'forced-colors', value:'active'}] })
  await waitFor(fill + ".content==='none'")
  await send('Emulation.setEmulatedMedia', { features: [] })
  await force(false)
  assert.equal(await evaluate(fill + '.content'), 'none')
  console.log(phone.width, 'Autofill styles, clear button, invalid state, inverted tint and forced colors OK')
  assert.deepEqual(errors, [])
  await tab.close()
  console.log(phone.width, 'Select labels, compact layout and accessible names OK')
}

const outDir = mkdtempSync(join(tmpdir(), 'fields-check-'))
const config = { root: resolve('perf/fixtures/check-fields'), configFile: false, logLevel: 'error', build: { outDir } }
let browser, server
try {
  await build({ ...config, plugins: [vue(), tailwind()] })
  server = await preview({ ...config, preview: { host: '127.0.0.1', port: 0 } })
  browser = await launch()
  for (const phone of [DESKTOP, PHONE]) await check(browser, server.resolvedUrls.local[0], phone)
} finally {
  await browser?.close()
  await server?.close()
  rmSync(outDir, { recursive: true, force: true })
}
