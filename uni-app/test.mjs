import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const server = await preview({
  configFile: false,
  build: { outDir: 'dist/build/h5' },
  preview: { host: '127.0.0.1', port: 5235 },
})
let browser
try {
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const errors = []
  page.on('pageerror', error => { console.error(error); errors.push(error.message) })
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  page.setDefaultTimeout(5000)
  // A new Chrome profile compiles the WebGL2 programs from a cold shader
  // cache. Measure this separately from the five-second interaction checks.
  const start = performance.now()
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('[data-page=route] [data-glass-ready]').first().waitFor({ timeout: 12000 })
  console.log('Roam first glass ready in', Math.round(performance.now()-start), 'ms')
  const tab = name => page.getByRole('radio', {name}).tap()
  const heading = text => page.getByRole('heading', {name:text}).waitFor()
  await heading('泸沽湖 · 一日路线')
  const canvas = await page.locator('[data-page=route] .glass-swipe-card canvas').first().elementHandle()
  // Check real WebGL animation as well as the retained DOM. Avoid FPS limits
  // here since the desktop test can use a software WebGL renderer.
  await page.evaluate(() => {
    const ctx = CanvasRenderingContext2D.prototype
    const draw = ctx.drawImage, fill = ctx.fillText
    let hidden = 0, labels = 0, frames = 0
    ctx.drawImage = function(...args) {
      if (this.canvas.closest('[data-glass-panel][inert]')) hidden++
      if (this.canvas.matches('header [role=radiogroup] > canvas')) frames++
      return draw.apply(this,args)
    }
    ctx.fillText = function(text,...args) {
      if (text==='行囊') labels++
      return fill.call(this,text,...args)
    }
    window.lensStats = () => ({hidden,labels,frames})
    window.unhookLens = () => { ctx.drawImage = draw; ctx.fillText = fill }
  })
  for (const [name, panel] of [['行囊','pack'], ['计划','plan'], ['路线','route']]) {
    await tab(name)
    await page.locator(`[data-page=${panel}]:not([inert])`).waitFor()
    if (panel==='pack') {
      await page.waitForFunction(() => window.lensStats().frames >= 12)
      const {frames,labels} = await page.evaluate(() => window.lensStats())
      assert.ok(labels > 0 && labels < frames*2, 'Moving the lens should reuse its label textures')
    }
    assert.equal(await page.locator('.panels > [inert]').count(), 2)
    assert.equal(await page.evaluate(() => {
      const panel = document.querySelector('.panels > :not([inert])')
      const rect = panel.getBoundingClientRect()
      return panel.contains(document.elementFromPoint(rect.x + 40, rect.y + 38))
    }), true)
  }
  assert.equal(await page.evaluate(() => window.lensStats().hidden), 0)
  await page.evaluate(() => window.unhookLens())
  assert.ok(await canvas.evaluate(c => c.isConnected))
  const openStop = page.locator('[aria-label^="展开操作"]').first()
  const reached = async number => {
    await page.waitForFunction(n => {
      const rect = selector => document.querySelector(selector)?.getBoundingClientRect()
      const slide = rect('.glass-carousel-item[data-active]')
      const view = rect('.glass-carousel-viewport')
      const marker = rect('.glass-carousel-indicator[data-positioned]')
      const dot = rect('[data-carousel-page="' + n + '"]')
      return !document.querySelector('[data-glass-glide], [data-glass-handoff]') &&
        slide && view && marker && dot && Math.abs(slide.left - view.left) < 2 &&
        Math.abs(marker.left + marker.width / 2 - dot.left - dot.width / 2) < 1
    }, number)
  }
  await openStop.tap()
  await page.locator('[data-open] .glass-swipe-action').tap()
  await page.getByText('1 / 3 已到访').waitFor()
  await openStop.tap()
  await page.locator('.glass-swipe-row[data-open]').waitFor()
  await page.getByRole('button',{name:'下一站'}).tap()
  await heading('大理 · 一日路线')
  await reached(2)
  await page.getByText('0 / 3 已到访').waitFor()
  assert.equal(await page.locator('.glass-swipe-row[data-open]').count(), 0)
  assert.ok(await canvas.evaluate(c => c.isConnected), 'Switching places should reuse the time slot glass')
  await page.getByRole('button',{name:'上一站'}).tap()
  await reached(1)
  await heading('泸沽湖 · 一日路线')
  await page.getByText('1 / 3 已到访').waitFor()
  // Reverse a running transition without snapping to the destination first.
  const reversed = await page.evaluate(async () => {
    const item = document.querySelector('.glass-carousel-item')
    const x = () => item.getBoundingClientRect().left
    const start = x()
    document.querySelector('.glass-carousel-arrow.is-next').click()
    const track = document.querySelector('.glass-carousel-track')
    const animation = track.getAnimations()[0]
    if (!animation) return false
    await animation.ready
    animation.pause()
    // A pending compositor animation must still cover the new scroll offset.
    animation.currentTime = -20
    if (Math.abs(x() - start) >= 2) return false
    animation.currentTime = 190
    const middle = x()
    document.querySelector('.glass-carousel-arrow.is-previous').click()
    return start - middle > 5 && start - middle < item.offsetWidth - 5 && Math.abs(x() - middle) < 2
  })
  assert.ok(reversed, 'Pending motion and reversals must start at the visible position')
  await reached(1)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.getByRole('button',{name:'下一站'}).tap()
  await heading('大理 · 一日路线')
  assert.equal(await page.locator('[data-glass-glide]').count(), 0)
  await reached(2)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.locator('input[role=combobox]').fill('月亮湾')
  await page.locator('[data-slot=command-item]').first().tap()
  await heading('喀纳斯 · 一日路线')
  await tab('行囊')
  await page.locator('input[data-slot=input]').fill('相机')
  await page.locator('[aria-label=添加]').tap()
  await page.getByText('相机',{exact:true}).waitFor()
  await page.locator('[role=checkbox]').first().tap()
  await page.locator('[aria-label=请先勾选已装物品]').waitFor()
  await tab('计划')
  await page.locator('[aria-label=增加人数]').tap()
  await page.locator('[role=switch]').tap()
  await page.locator('[role=switch][aria-checked=true]').waitFor()
  await page.locator('[data-slot=accordion-trigger]').first().tap()
  await page.getByText(/核实景点/).waitFor()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await page.reload()
  await heading('喀纳斯 · 一日路线')
  await page.locator('[data-slot=carousel-item][data-active][aria-label=喀纳斯]').waitFor()
  await page.locator('.ticket').getByText('3 人').waitFor()
  await tab('行囊')
  await page.getByText('相机',{exact:true}).waitFor()
  console.log('Roam routes, search, packing, settings and persistence passed')
  await page.goto('about:blank')
  await page.goto(server.resolvedUrls.local[0] + '#/pages/index/index')
  await page.waitForFunction(() => document.querySelectorAll('[data-glass-ready]').length === 2)
  await page.waitForFunction(() => {
    const canvases = [...document.querySelectorAll('.lg-mount canvas')]
    return canvases.length === 4 && canvases.every(c =>
      c.width && c.height && c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some(v => v))
  })
  await page.screenshot({ path: 'dist/demo.png' })
  assert.equal(await page.locator('[data-glass-ready]').count(), 2)
  assert.equal(await page.locator('.lg-mount canvas').count(), 4)
  for (let i = 0; i < 3; ++i) {
    await page.locator('.lg-button button').tap()
    await page.getByText('暂停动效').waitFor()
    await page.locator('[role=switch][aria-checked=true]').tap()
    await page.getByText('开始动效').waitFor()
    await page.locator('[role=switch][aria-checked=false]').waitFor()
  }
  const track = await page.locator('[data-slot=slider-track]').boundingBox()
  const cdp = await page.context().newCDPSession(page)
  for (const [type, fraction] of [['touchStart', 0.68], ['touchMove', 0.45], ['touchMove', 0.20], ['touchEnd', null]]) {
    if (type === 'touchEnd') {
      await page.waitForFunction(() => document.querySelector('input[role=slider]').valueAsNumber < 30)
      assert.equal(await page.locator('.counter').innerText(), '68%')
    }
    await cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: fraction === null ? [] : [{ x: track.x + track.width * fraction, y: track.y + track.height / 2 }],
    })
  }
  await page.waitForFunction(() => parseInt(document.querySelector('.counter').textContent) < 30)
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : getContext.call(this, type, ...args)
    }
  })
  await page.reload()
  await page.locator('.lg-button button').tap()
  await page.locator('[role=switch][aria-checked=true]').waitFor()
  assert.equal(await page.locator('[data-glass-ready]').count(), 0)
  assert.equal(await page.locator('.lg-mount canvas').count(), 4)
  assert.deepEqual(errors, [])
  console.log('GlassCard, GlassButton, GlassSwitch and GlassSlider passed')
} finally {
  await browser?.close()
  server.httpServer.close()
}
