import assert from 'node:assert/strict'
import { DESKTOP, PHONE, openTab, sleep } from '../lib/cdp.mjs'
import { clockSource } from '../lib/clock.mjs'

// Tab through the live triggers. A shadow-based ring disappears only once the
// renderer owns the background, so checking :focus-visible alone is insufficient.
async function checkTriggers(tab, url) {
  const { send, evaluate, waitFor } = tab
  const press = async (key, code) => {
    for (const type of ['rawKeyDown', 'keyUp']) {
      await send('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: code })
    }
  }
  const ready = "document.querySelectorAll('#triggers button[data-glass-ready]').length === 7"
  await tab.goto(url + '?triggers')
  await waitFor(ready)
  for (const label of ['Button', 'Action Button', 'Select', 'Dropdown', 'Popover', 'Menu', 'Menu trigger', 'Checkbox']) {
    await press('Tab', 9)
    const state = await evaluate(`(() => {
      const el = document.activeElement
      const style = getComputedStyle(el)
      return [el.matches(':focus-visible'), el.hasAttribute('data-glass-ready'),
        style.outlineStyle, style.outlineWidth, style.outlineOffset]
    })()`)
    assert.deepEqual(state, [true, label !== 'Checkbox', 'solid', '2px', '2px'], label)
  }
  console.log('Keyboard focus stays visible on ready glass controls and Checkbox OK')

  await press('Tab', 9)
  await send('Input.insertText', { text: 'n' })
  const separator = "document.querySelector('#triggers .h-px')"
  await waitFor(`${separator}?.closest('[data-glass-host]').offsetHeight > 96`)
  assert.equal(await evaluate(`getComputedStyle(${separator}).opacity`), '1')
  await press('Backspace', 8)
  // The line must finish fading while the closing spring still holds the results.
  await waitFor(`${separator} && getComputedStyle(${separator}).opacity === '0'`, 1200)
  await send('Input.insertText', { text: 'n' })
  await waitFor(`${separator} && getComputedStyle(${separator}).opacity === '1'`, 1200)
  console.log('Search divider fades on clearing and returns on retyping OK')

  for (const scenario of ['dialog', 'scale=0.8', 'scale=0']) {
    await tab.goto(url + '?triggers&' + scenario)
    await waitFor(ready)
    if (scenario === 'dialog') {
      await waitFor("document.querySelector('[role=dialog]')?.getAnimations().length === 0")
    }
    if (scenario === 'scale=0') await evaluate("document.querySelector('#triggers').style.scale = '1'")
    // At rest the canvas transform origin is the glass centre. Compare in
    // screen space, before a pointer event can force a fresh measurement.
    const errors = await evaluate(`[...document.querySelectorAll('#triggers [data-glass-anchor]')].map(host => {
      const canvas = host.querySelector('canvas')
      const [x, y] = getComputedStyle(canvas).transformOrigin.split(' ').map(parseFloat)
      const box = host.getBoundingClientRect()
      const rect = canvas.getBoundingClientRect()
      return Math.max(
        Math.abs(rect.left + x * rect.width / canvas.offsetWidth - box.left - box.width / 2),
        Math.abs(rect.top + y * rect.height / canvas.offsetHeight - box.top - box.height / 2)
      )
    })`)
    assert.ok(errors.length === 5 && errors.every(px => Number.isFinite(px) && px < 0.6), scenario + ': ' + JSON.stringify(errors))
  }
  console.log('Popup triggers stay centred through dialog entry, parent scaling and zero-scale reveal OK')
}

export async function checkInteractions(browser, url) {
  const tab = await openTab(browser, { phone: { ...DESKTOP, height: 1120, dpr: 1 } })
  await checkTriggers(tab, url)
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
    const progress = "document.querySelector('[role=progressbar][aria-label=Download]')"
    assert.equal(await evaluate(`${progress}.hasAttribute('aria-valuenow')`), false)
    assert.equal(await evaluate(`getComputedStyle(${progress}.querySelector('.progress-pulse')).animationName === 'none'`), reduced)
    // Check the pixels as well as ARIA. A sleeping lens could otherwise stay at its initial value.
    await evaluate('controls.progress = 32')
    const liquid = `${progress}.querySelector('.progress-channel[data-ready] canvas')`
    await waitFor(liquid, 3000)
    const extent = `(() => {
      const c = ${liquid}
      const row = c.getContext('2d').getImageData(0, c.height >> 1, c.width, 1).data
      return Math.ceil((row.findLastIndex((v, i) => i % 4 === 3 && v > 100) + 1) / 4) / c.width
    })()`
    assert.ok(Math.abs(await evaluate(extent) - .25) < .015)
    // Sample the portion that was already filled, excluding the advancing tip.
    // A travelling thumb on a flat bar should fail this check.
    const surface = `(() => {
      const c = ${liquid}
      const { width, height, data } = c.getContext('2d').getImageData(0, 0, c.width, c.height)
      const heights = []
      for (let x = 18; x < width * .24; x += 3) {
        let y = 0
        while (y < height && data[(width * y + x) * 4 + 3] < 128) y++
        heights.push(y)
      }
      return heights
    })()`
    const level = await evaluate(surface)
    assert.equal(new Set(level).size, 1)
    // At rest the underlying glass must remain visible through the fill.
    const alpha = `(() => {
      const c = ${liquid}
      return c.getContext('2d').getImageData(c.width >> 3, c.height >> 1, 1, 1).data[3]
    })()`
    const initialAlpha = await evaluate(alpha)
    assert.ok(initialAlpha > 100 && initialAlpha < 220, 'translucent progress tint')
    await evaluate('controls.progressTint = 0; controls.refraction = 0')
    await waitFor(`${alpha} < 80`, 2000)
    const track = `${progress}.querySelector('.progress-track[data-glass-ready] > canvas')`
    await waitFor(track, 2000)
    const stripe = `(() => {
      const c = ${track}
      return c.getContext('2d').getImageData(32, c.height >> 1, 60, 1).data.join()
    })()`
    const straight = await evaluate(stripe)
    await evaluate('controls.progressTint = 1; controls.refraction = 4')
    await waitFor(`${alpha} === 255 && ${stripe} !== '${straight}'`, 2000)
    await evaluate('controls.progressTint = controls.refraction = undefined')
    await waitFor(`${alpha} === ${initialAlpha}`, 2000)
    await evaluate('controls.progress = 96; controls.caption = false')
    assert.equal(await evaluate(`${progress}.querySelector('.progress-caption') === null`), true)
    if (!reduced) {
      await waitFor(`new Set(${surface}).size >= 3`, 2000)
      // The moving fill samples the striped backdrop even below the crests.
      await waitFor(`(() => {
        const c = ${liquid}
        const row = c.getContext('2d').getImageData(20, c.height >> 1, 55, 1).data
        const red = row.filter((_, i) => i % 4 === 0)
        return Math.max(...red) - Math.min(...red) > 55
      })()`, 2000)
      const crest = await evaluate(surface)
      await sleep(70)
      assert.notDeepEqual(await evaluate(surface), crest)
    }
    await waitFor(`${extent} > .26`, 2000)
    if (reduced) assert.ok(Math.abs(await evaluate(extent) - .75) < .015)
    await waitFor(`Math.abs(${extent} - .75) < .015`, 2000)
    await waitFor(`new Set(${surface}).size === 1`, 2000)
    await evaluate('controls.caption = true; controls.intensity = 0; controls.progress = 120')
    await waitFor(`${extent} > .8`, 2000)
    // The antialiased edge can land one pixel higher at a different length.
    const still = await evaluate(surface)
    assert.equal(new Set(still).size, 1)
    assert.ok(Math.abs(still[0] - level[0]) <= 1)
    for (const [value, expected, text] of [[64, 64, '50%'], [127.9, 127.9, '99%'], [135, 128, '100%'], [-1, 0, '0%']]) {
      await evaluate(`controls.progress = ${value}`)
      assert.deepEqual(await evaluate(`(() => {
        const el = ${progress}
        return [el.getAttribute('aria-valuenow'), el.getAttribute('aria-valuemax'), el.textContent.trim()]
      })()`), [String(expected), '128', 'Download' + text])
    }
    await waitFor(`${extent} === 0`, 2000)
    await evaluate('controls.total = 0')
    assert.equal(await evaluate(`${progress}.hasAttribute('aria-valuenow')`), false)
    await evaluate("controls.shape = 'semicircle'")
    const arc = `${progress}.querySelector('.arc-channel[data-ready] canvas')`
    const pulse = `${progress}.querySelector('.arc-pulse')`
    await waitFor(pulse)
    assert.equal(await evaluate(`getComputedStyle(${pulse}).animationName === 'none'`), reduced)
    await evaluate('controls.total = 128; controls.progress = 0; controls.intensity = 1')
    await waitFor(arc)
    // Sample left, top and right along the arc. Its centre must stay clear.
    const arcPixels = `(() => {
      const c = ${arc}
      const ctx = c.getContext('2d')
      return [[17,120],[120,17],[223,120],[120,120]].map(([x,y]) =>
        Number(ctx.getImageData(x * c.width / 240, y * c.height / 138, 1, 1).data[3] > 100)).join('')
    })()`
    for (const [value, pixels] of [[0,'0000'], [64,'1100'], [128,'1110'], [0,'0000']]) {
      await evaluate(`controls.progress = ${value}`)
      await waitFor(`${arcPixels} === '${pixels}'`, 2500)
      assert.equal(await evaluate(`${progress}.querySelector('.arc-percent').textContent`), value / 128 * 100 + '%')
      assert.equal(await evaluate(`${progress}.getAttribute('aria-valuenow')`), String(value))
    }
    await evaluate("controls.shape = 'linear'; controls.progress = 64")
    await waitFor(`${liquid} && Math.abs(${extent} - .5) < .015`, 2000)
    console.log('Progress bounds, unknown total and motion preferences OK')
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

      await click('#open-sheet')
      await waitFor('controls.opened', 3000)
      await click('.glass-sheet-close')
      await reopenSheet(tab, false)
      await click('.glass-sheet-close')
      await waitFor("!controls.opened && document.activeElement.id === 'open-sheet'", 3000)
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

  await click('#open-sheet')
  await waitFor("controls.opened && document.activeElement.matches('.glass-sheet-handle')", 3000)
  assert.equal(await evaluate("document.querySelectorAll('.glass-sheet-close').length"), 1)
  await evaluate('controls.showClose = false')
  await waitFor("!document.querySelector('.glass-sheet-close')", 2000)
  await key('keyDown', 'ArrowUp', 38)
  await key('keyUp', 'ArrowUp', 38)
  await waitFor('controls.snap === 0.9', 2000)
  await key('keyDown', 'Escape', 27)
  await key('keyUp', 'Escape', 27)
  await waitFor("!controls.opened && document.activeElement.id === 'open-sheet'", 3000)
  console.log('Sheet default close button, hidden button, keyboard resize, Escape and focus return with reduced motion OK')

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
  await checkSheet(browser, url)
}

// A DOM .click() bypasses the drawer's pointer guard. Press the real trigger
// while the outgoing backdrop still exists, then check the new modal session.
async function reopenSheet(tab, touch) {
  const { evaluate, waitFor } = tab
  await waitFor("!controls.sheet && document.querySelector('.glass-sheet-backdrop[data-ending-style]')", 1000)
  const [x, y] = await evaluate(`(() => {
    const r = document.querySelector('#open-sheet').getBoundingClientRect()
    return [r.left + r.width / 2, r.top + r.height / 2]
  })()`)
  if (touch) {
    await tab.touch('touchStart', x, y)
    await tab.touch('touchEnd', x, y)
  } else {
    await tab.mouse('mousePressed', x, y)
    await tab.mouse('mouseReleased', x, y)
  }
  await waitFor(`(() => {
    const panel = document.querySelector('.glass-sheet[data-open]')
    return controls.sheet && panel?.contains(document.activeElement) && !panel.getAnimations().length &&
      document.querySelector('#open-sheet').closest('[inert]') &&
      Math.abs(panel.getBoundingClientRect().top - innerHeight * (1 - controls.snap)) < 1
  })()`, 3000)
  console.log('Sheet reopens during exit on the first ' + (touch ? 'tap' : 'click') + ' OK')
}

async function checkSheet(browser, url) {
  const tab = await openTab(browser, { phone: { ...PHONE, dpr: 2 } })
  const { evaluate, waitFor } = tab
  const settled = fraction => waitFor(`(() => {
    const rect = document.querySelector('.glass-sheet-frame').getBoundingClientRect()
    return controls.opened && controls.snap === ${fraction} && !document.querySelector('.glass-sheet').getAnimations().length &&
      Math.abs(rect.height - innerHeight * ${fraction}) < 1 && Math.abs(rect.bottom - innerHeight) < 1
  })()`, 3500)
  async function swipe(selector, distance, beforeRelease) {
    const y = await evaluate(`(() => {
      const r = document.querySelector('${selector}').getBoundingClientRect()
      return r.y + r.height / 2
    })()`)
    const x = PHONE.width / 2
    await tab.touch('touchStart', x, y)
    for (let i = 1; i <= 10; i++) {
      await tab.touch('touchMove', x, y + distance * i / 10)
      await sleep(16)
    }
    if (beforeRelease) await beforeRelease()
    await tab.touch('touchEnd', x, y + distance)
  }
  async function scrollAt(fraction) {
    // Pulling down at the top must not shrink or dismiss the sheet.
    await evaluate("document.querySelector('.glass-sheet-body').scrollTop = 0")
    await swipe('.glass-sheet-body', 85)
    await settled(fraction)
    // Start one swipe from the end. A pending scrollend from the reset above
    // must not be mistaken for the end of this gesture.
    await evaluate(`(() => {
      const body = document.querySelector('.glass-sheet-body')
      body.scrollTop = body.scrollHeight - body.clientHeight - 80
      window.scrolled = false
      function reachedEnd() {
        if (body.scrollHeight - body.clientHeight - body.scrollTop > 1) return
        body.removeEventListener('scrollend', reachedEnd)
        window.scrolled = true
      }
      body.addEventListener('scrollend', reachedEnd)
    })()`)
    await swipe('.glass-sheet-body', -140)
    await waitFor('window.scrolled', 3000)
    await settled(fraction)
    assert.ok(await evaluate(`(() => {
      const body = document.querySelector('.glass-sheet-body')
      const last = body.lastElementChild.getBoundingClientRect()
      return last.top >= body.getBoundingClientRect().top &&
        last.bottom <= document.querySelector('.glass-sheet-footer').getBoundingClientRect().top
    })()`), 'The last row must be visible above the pinned footer')
  }
  await tab.goto(url + '?interactions&sheet')
  await waitFor("document.querySelector('#open-sheet')", 5000)
  await evaluate(`(() => {
    document.body.style.cssText = 'margin:0; min-height:100vh; background:red'
    const band = document.createElement('div')
    band.style.cssText = 'position:fixed; inset:0 0 auto; height:40vh; background:blue; pointer-events:none'
    document.body.prepend(band)
  })()`)
  await evaluate("document.querySelector('#open-sheet').click()")
  await settled(0.6)
  // Both layers should show the sheet's muted red. A direct page sample is
  // pure red and an empty snapshot is neutral, even if the text looks fine.
  await waitFor(`(() => {
    const redness = selector => {
      const canvas = document.querySelector(selector + '[data-glass-ready] canvas')
      if (!canvas) return NaN
      const [red, green] = canvas.getContext('2d').getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data
      return red - green
    }
    const sheet = redness('.glass-sheet-surface')
    return sheet > 15 && sheet < 130 && Math.abs(redness('#sheet-done') - sheet) < 20
  })()`, 3000)
  console.log('Sheet footer button samples the frosted surface OK')
  await scrollAt(0.6)
  // This point crosses the red/blue boundary before release. A cached panel
  // moving with a frozen picture would keep showing red until it settles.
  const colour = `(() => {
    const canvas = document.querySelector('.glass-sheet-surface canvas')
    const [red, , blue] = canvas.getContext('2d').getImageData(canvas.width / 2, canvas.height / 6, 1, 1).data
    return blue - red
  })()`
  assert.ok(await evaluate(colour) < -15)
  await swipe('.glass-sheet-handle', -210, () => waitFor(
    `document.querySelector('.glass-sheet[data-dragging]') && ${colour} > 15`, 2000))
  await settled(0.9)
  assert.ok(await evaluate(colour) > 15)
  console.log('Sheet refraction tracks the backdrop during a drag and after snapping OK')
  await scrollAt(0.9)
  // Sample the list at the end of its scroll range. The footer must travel
  // with the sheet instead of shrinking the list on its way out.
  const layout = `(() => {
    const top = document.querySelector('.glass-sheet').getBoundingClientRect().top
    const footer = document.querySelector('.glass-sheet-footer').getBoundingClientRect().top
    const body = document.querySelector('.glass-sheet-body')
    return { top, footerOffset: footer - top, height: body.clientHeight, scroll: body.scrollTop }
  })()`
  const before = await evaluate(layout)
  await tab.touch('touchStart', 20, 20)
  await tab.touch('touchEnd', 20, 20)
  await waitFor("document.querySelector('.glass-sheet[data-ending-style]')?.getAnimations().length", 1000)
  const during = await evaluate(`(() => {
    for (const a of document.querySelector('.glass-sheet').getAnimations()) {
      a.currentTime = a.effect.getTiming().duration * 0.2
    }
    return ${layout}
  })()`)
  assert.ok(during.top > before.top + 1 && during.top < PHONE.height)
  assert.ok(Math.abs(during.footerOffset - before.footerOffset) < 1)
  assert.equal(during.height, before.height)
  assert.equal(during.scroll, before.scroll)
  await waitFor('!controls.sheet && !controls.opened', 3000)
  await evaluate('controls.sheet = true')
  await settled(0.9)
  await evaluate('controls.snap = 0.3')
  await settled(0.3)
  await scrollAt(0.3)
  await swipe('.glass-sheet-handle', 185)
  await waitFor('!controls.sheet && !controls.opened', 3000)
  await evaluate('controls.locked = true; controls.snap = 0.3; controls.sheet = true')
  await settled(0.3)
  await swipe('.glass-sheet-handle', -220)
  await tab.touch('touchStart', 20, 20)
  await tab.touch('touchEnd', 20, 20)
  await sleep(350)
  assert.deepEqual(await evaluate('[controls.sheet, controls.snap]'), [true, 0.3])
  await evaluate('controls.showClose = false')
  await waitFor("!document.querySelector('.glass-sheet-close')", 2000)
  await evaluate("document.querySelector('#sheet-done').click()")
  await reopenSheet(tab, true)
  await settled(0.3)
  assert.equal(await evaluate("document.querySelector('.glass-sheet-close') === null"), true)
  await evaluate('controls.showClose = true')
  await waitFor("!!document.querySelector('.glass-sheet-close')", 2000)
  // Reversing the exit must also resume glass updates. At 30% the centre
  // of the full-height canvas is offscreen. Sample the visible portion.
  await evaluate(`document.body.style.background = 'blue'
    document.querySelector('.glass-sheet-surface').dispatchEvent(new Event('glass-refresh'))`)
  await waitFor(`${colour} > 15`, 3000)
  await evaluate("document.querySelector('.glass-sheet-close').click()")
  await waitFor('!controls.opened', 3000)
  // Compare the actual spring durations, independent of CPU and frame rate.
  async function durations(tempo, speed) {
    const duration = () => evaluate(`Math.max(...document.querySelector('.glass-sheet').getAnimations()
      .map(animation => animation.effect.getTiming().duration))`)
    await evaluate(`controls.tempo = '${tempo}'; controls.speed = ${speed}; controls.sheet = true`)
    const opening = await duration()
    await settled(0.3)
    await evaluate('controls.sheet = false')
    const closing = await duration()
    await waitFor('!controls.opened', 3000)
    return [opening, closing]
  }
  const normal = await durations('default')
  const quick = await durations('quick')
  const slow = await durations('quick', 0.5)
  for (const i of [0, 1]) {
    assert.ok(quick[i] > 0 && quick[i] < normal[i] * 0.6)
    assert.ok(slow[i] > normal[i] * 1.8)
  }
  await tab.close()
  console.log('Sheet handle, independent scrolling at each stop, pinned footer, dismissal and speed OK')
}
