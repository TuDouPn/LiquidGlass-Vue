import assert from 'node:assert/strict'
import { DESKTOP, openTab, sleep } from '../lib/cdp.mjs'
import { clockSource } from '../lib/clock.mjs'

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
    const bar = '#navigation'
    const origin = await point(bar, 0.17)
    const destination = await point(bar)
    const dragTab = (x, y) => send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'left', buttons: 1 })
    // A stationary press must lift the lens at the destination without navigating.
    await tab.mouse('mousePressed', destination.x, destination.y)
    assert.deepEqual(await evaluate(`[
      document.querySelector('#navigation [data-active]').ariaLabel,
      document.querySelector('#navigation [aria-current]').ariaLabel,
      controls.navigations
    ]`), ['Music', 'Notes', 0])
    if (!reduced) {
      await waitFor(`(() => {
        const button = document.querySelector('#navigation [data-active]')
        const box = button.getBoundingClientRect()
        const lens = button.parentElement.querySelector('canvas')
        const rect = lens.getBoundingClientRect()
        if (!rect.width) return false
        const x = (box.left + box.width / 2 - rect.left) * lens.width / rect.width
        const pixel = y => lens.getContext('2d').getImageData(x, (y - rect.top) * lens.height / rect.height, 1, 1).data
        // The blue circle must be in the lens texture, not just overlaid on it.
        const icon = button.querySelector('svg').getBoundingClientRect()
        const [red, , blue] = pixel(icon.top + icon.height / 2)
        return pixel(box.top - 5)[3] > 220 && blue - red > 90
      })()`, 2000)
      // Sample beside the icon. The orange backdrop must show through the
      // lifted lens and disappear when the tint changes without another press.
      const warmth = `(() => {
        const lens = document.querySelector('#navigation [data-glass-moving] canvas')
        const rect = lens.getBoundingClientRect()
        const x = (${destination.x} + 30 - rect.left) * lens.width / rect.width
        const y = (${destination.y} - rect.top) * lens.height / rect.height
        const [red, , blue] = lens.getContext('2d').getImageData(x, y, 1, 1).data
        return red - blue
      })()`
      await waitFor(warmth + ' > 120', 2000)
      await evaluate('controls.barTint = 1')
      await waitFor(warmth + ' < 40', 2000)
    }
    await tab.mouse('mouseReleased', destination.x, destination.y - 100)
    assert.equal(await evaluate("document.querySelector('#navigation [data-active]').ariaLabel"), 'Notes')
    await tab.mouse('mousePressed', origin.x, origin.y)
    await dragTab(destination.x, destination.y)
    const lensAt = x => `(() => {
      const lens = document.querySelector('#navigation [data-glass-moving] canvas')
      const rect = lens.getBoundingClientRect()
      const x = (${x} - rect.left) * lens.width / rect.width
      const y = (${origin.y} - rect.top) * lens.height / rect.height
      return lens.getContext('2d').getImageData(x, y, 1, 1).data[3] > 200
    })()`
    if (!reduced) await waitFor(lensAt(destination.x), 2000)
    // Without releasing, leave the track, pass over a disabled item and return.
    await dragTab(destination.x, destination.y - 100)
    assert.equal(await evaluate("document.querySelector('#navigation [data-active]').ariaLabel"), 'Notes')
    if (!reduced) await waitFor(lensAt(origin.x), 2000)
    const disabledTab = await point(bar, 0.83)
    await dragTab(disabledTab.x, disabledTab.y)
    assert.equal(await evaluate("document.querySelector('#navigation [data-active]').ariaLabel"), 'Notes')
    await dragTab(destination.x, destination.y)
    assert.equal(await evaluate("document.querySelector('#navigation [data-active]').ariaLabel"), 'Music')
    assert.equal(await evaluate('controls.navigations'), 0)
    await tab.mouse('mouseReleased', destination.x, destination.y)
    assert.equal(await evaluate('document.activeElement.ariaLabel'), 'Music')
    assert.deepEqual(await evaluate('[controls.destination, controls.navigations]'), ['music', 1])
    await key('keyDown', 'ArrowRight', 39)
    await key('keyUp', 'ArrowRight', 39)
    assert.equal(await evaluate("document.activeElement.getAttribute('aria-label')"), 'Notes')
    await click(bar, 0.83)
    assert.deepEqual(await evaluate('[controls.destination, controls.navigations]'), ['music', 1])

    if (!reduced) {
      // Collapse during a switch. The lit canvas must follow the shorter button
      // before the static selection takes over, including its bottom edge.
      await click(bar, 0.17)
      await evaluate("document.body.style.minHeight = '200vh'; scrollTo(0, 100)")
      await waitFor(`(() => {
        const button = document.querySelector('#navigation [aria-current]')
        const box = button.getBoundingClientRect()
        const lens = button.parentElement.querySelector('canvas')
        const rect = lens.getBoundingClientRect()
        if (box.height > 44 || !rect.width) return false
        const x = (box.left + box.width / 2 - rect.left) * lens.width / rect.width
        const alpha = y => lens.getContext('2d').getImageData(x, (y - rect.top) * lens.height / rect.height, 1, 1).data[3]
        return alpha(box.bottom - 4) > 220 && alpha(box.bottom + 5) < 60
      })()`, 2000)
      // The visible content can change on scroll without changing the selection
      // or the accessible name. Missing icons must never leave an empty button.
      const content = `(() => {
        const tab = document.querySelector('#navigation [aria-current]')
        const icon = tab.querySelector('svg')
        const text = tab.querySelector('.bar-label')
        return tab.ariaLabel === 'Notes' && [
          icon?.getBoundingClientRect().height ? 'icon' : '',
          text?.getBoundingClientRect().height ? 'text' : ''
        ].join('')
      })()`
      await waitFor(content + " === 'icon'")
      await evaluate("controls.barMode = { expanded: 'icon', collapsed: 'text' }")
      await waitFor(content + " === 'text'")
      await evaluate("scrollTo(0, 0)")
      await waitFor(content + " === 'icon'")
      await evaluate("controls.barMode = 'icon'; controls.showIcons = false")
      await waitFor(content + " === 'text'")
      await evaluate("controls.barMode = 'text'; controls.showIcons = true; scrollTo(0, 100)")
      await waitFor("document.querySelector('#navigation[data-compact]') && " + content + " === 'text'")
      await evaluate("controls.barMode = { collapsed: 'both' }")
      await waitFor(content + " === 'icontext'")
      assert.deepEqual(await evaluate('[controls.destination, controls.navigations]'), ['notes', 2])
      await evaluate("controls.barMode = undefined; scrollTo(0, 0); document.body.style.minHeight = ''")
    }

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
  console.log('Tab Bar press, cancellation, drag and disabled destinations OK')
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

  // Release mid-flight on the way back to the first tab. A slower spring on
  // release used to carry the left rim right through the edge of the canvas.
  await send('Page.addScriptToEvaluateOnNewDocument', { source: clockSource() })
  await open(false)
  await evaluate('__clock.freeze()')
  const first = await point('#navigation', 0.17)
  await click('#navigation')
  await evaluate('__clock.frame(24, 1000 / 60)')
  await tab.mouse('mousePressed', first.x, first.y)
  await evaluate('__clock.frame(3, 1000 / 60)')
  await tab.mouse('mouseReleased', first.x, first.y)
  await evaluate('__clock.frame(7, 1000 / 60)')
  assert.ok(await evaluate(`(() => {
    const lens = document.querySelector('#navigation [data-glass-moving] canvas')
    const rect = lens.getBoundingClientRect()
    const y = (${first.y} - rect.top) * lens.height / rect.height
    const alpha = x => lens.getContext('2d').getImageData(x, y, 1, 1).data[3]
    return alpha(0) < 100 && alpha((${first.x} - rect.left) * lens.width / rect.width) > 220
  })()`), 'The lifted lens must cover the first tab and clear the canvas edge')
  await tab.close()
}
