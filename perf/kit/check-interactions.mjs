import assert from 'node:assert/strict'
import { DESKTOP, openTab, sleep } from '../lib/cdp.mjs'

export async function checkInteractions(browser, url) {
  const tab = await openTab(browser, { phone: { ...DESKTOP, height: 1120, dpr: 1 } })
  const { send, evaluate, waitFor } = tab
  const point = (selector, at = 0.5) => evaluate(`(() => {
    const r = document.querySelector('${selector}').getBoundingClientRect()
    return { x: r.left + r.width * ${at}, y: r.top + r.height / 2 }
  })()`)
  async function click(selector, at) {
    const { x, y } = await point(selector, at)
    await tab.mouse('mousePressed', x, y)
    await tab.mouse('mouseReleased', x, y)
  }
  const key = (type, key, windowsVirtualKeyCode) => send('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode })
  const open = async reduced => {
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }] })
    await tab.goto(url + '?interactions')
    await waitFor("document.querySelector('[data-reel=minute]') && document.querySelector('#action button[data-glass-ready]')", 5000)
  }

  for (const reduced of [false, true]) {
    await open(reduced)
    const minute = await point('[data-reel=minute]')
    const wheel = deltaY => send('Input.dispatchMouseEvent', { type: 'mouseWheel', ...minute, deltaY, deltaX: 0 })
    await wheel(60)
    await waitFor("controls.time === '09:05'", 3000)
    for (let i = 0; i < 4; i++) await wheel(15)
    await waitFor("controls.time === '09:10'", 3000)

    const slide = '#confirm [role=slider]'
    const thumb = await point(slide, 0.068)
    const drag = async at => send('Input.dispatchMouseEvent', {
      type: 'mouseMoved', ...await point(slide, at), button: 'left', buttons: 1,
    })
    await tab.mouse('mousePressed', thumb.x, thumb.y)
    await drag(0.37)
    await waitFor("Number(document.querySelector('#confirm [role=slider]').ariaValueNow) > 5", 2000)
    await evaluate('controls.disabled = true')
    await drag(0.98)
    const end = await point(slide, 0.98)
    await tab.mouse('mouseReleased', end.x, end.y)
    await waitFor("document.querySelector('#confirm [role=slider]').ariaValueNow === '0'", 2000)
    if (!reduced) {
      await evaluate('controls.disabled = false')
      await evaluate("document.querySelector('#confirm [role=slider]').focus()")
      await key('keyDown', 'Enter', 13)
      await waitFor("Number(document.querySelector('#confirm [role=slider]').ariaValueNow) > 5", 2000)
      await evaluate('controls.disabled = true')
      await sleep(1100)
      await key('keyUp', 'Enter', 13)
    }
    assert.equal(await evaluate('controls.confirmations'), 0)
    await evaluate('controls.disabled = false')
    await evaluate("document.querySelector('#confirm [role=slider]').focus()")
    await key('keyDown', 'End', 35)
    await key('keyUp', 'End', 35)
    await waitFor('controls.confirmations === 1', 2500)
    if (!reduced) {
      // The sweep makes its button inert until the work settles. Reset must free it
      // even when the first request is still pending.
      await click('#action button')
      await waitFor("document.querySelector('#action button').inert", 2000)
      await evaluate('window.firstAction = pendingAction; controls.reset++')
      await waitFor("!document.querySelector('#action button').inert", 2000)
      await click('#action button')
      await waitFor('pendingAction !== firstAction', 2000)
      await evaluate('firstAction.resolve()')
      await evaluate("pendingAction.reject(new Error('retry'))")
      await waitFor('controls.errors === 1', 2000)
      assert.equal(await evaluate('controls.changes'), 0)
    }
  }
  console.log('Date Reel wheel input and interrupted confirmation gestures OK')

  await click('#integer .cursor-grab', 0.6)
  await click('#decimal .cursor-grab', 0.3)
  assert.deepEqual(await evaluate('[controls.integer, controls.decimal]'), [7, 0.3])
  assert.deepEqual(await evaluate("Object.fromEntries(new FormData(document.querySelector('form')))"), { integer: '7', decimal: '0.3' })
  assert.match(await evaluate("document.querySelector('#decimal').innerText"), /0\.3/)
  await evaluate('controls.integer = 5')
  await evaluate("document.querySelector('#integer [role=slider], #integer input').focus()")
  await key('keyDown', 'ArrowRight', 39)
  await key('keyUp', 'ArrowRight', 39)
  assert.equal(await evaluate('controls.integer'), 7)
  console.log('Slider pointer, keyboard, readout and form values OK')

  await click('.search-input')
  await send('Input.insertText', { text: 'No' })
  await waitFor(`(() => {
    const item = document.querySelector('[data-glass-item]')
    if (!item) return false
    const r = item.getBoundingClientRect()
    return item.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
  })()`, 2000)
  await click('[data-glass-item]')
  await waitFor('!!window.finishSelection', 2000)
  await click('.search-input')
  await evaluate("document.querySelector('.search-input').select()")
  await send('Input.insertText', { text: 'Mu' })
  await evaluate('finishSelection()')
  await waitFor('controls.selections === 1', 2000)
  assert.equal(await evaluate('controls.query'), 'Mu')
  console.log('Late selection preserves the new search query OK')

  // Reduced motion takes the sweep fallback path, so no animation delay is needed.
  for (const finish of ['resolve', 'reject']) {
    await click('#action button')
    await waitFor("document.querySelector('#action button').dataset.state === 'pending'", 2000)
    await evaluate('controls.reset++')
    await evaluate(`pendingAction.${finish}()`)
    assert.deepEqual(await evaluate('[controls.changes, controls.errors]'), [0, 0])
  }
  await click('#action button')
  await evaluate('pendingAction.resolve()')
  await waitFor('controls.changes === 1', 2000)
  console.log('Reset ignores late action success and failure, next action runs once OK')
  await tab.close()
}
