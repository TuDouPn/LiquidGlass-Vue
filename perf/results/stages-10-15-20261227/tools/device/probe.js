// Script injected only into the dedicated local test document, before Vue.
(() => {
  'use strict'
  const mode = new URLSearchParams(location.search).get('probe')
  const automated = mode.startsWith('cdp-')
  const touch = mode === 'android' || mode === 'cdp-touch'
  const input = touch ? 'touch' : 'mouse'
  const now = () => performance.now()
  const start = now()
  const ua = navigator.userAgent
  const browserMatches = mode === 'android' ? /Android/i.test(ua) && /Chrome\//.test(ua) && !/EdgA|SamsungBrowser|; wv\)/.test(ua)
    : mode === 'safari' ? /Macintosh/.test(ua) && /Version\/.*Safari\//.test(ua) && !/Chrome|Chromium|CriOS|Edg\//.test(ua)
      : null
  const readViewport = () => ({
    width: innerWidth, height: innerHeight, dpr: devicePixelRatio, zoom: window.visualViewport?.scale,
    visualWidth: window.visualViewport?.width, visualHeight: window.visualViewport?.height,
  })
  let declaration, previousTheme
  try {
    declaration = JSON.parse(sessionStorage.getItem('lg-device'))
    sessionStorage.removeItem('lg-device')
    previousTheme = localStorage.getItem('liquidglass-vue-theme')
  } catch {}
  const declared = !automated && declaration?.mode === mode && Date.now() - declaration.at >= 0 && Date.now() - declaration.at < 60000
  const report = {
    version: 1, buildIndexSha256: document.currentScript.dataset.site, started: new Date().toISOString(),
    mode, input, automated, declared, browserMatches, hardwareProven: false,
    classification: automated ? 'desktop-CDP-emulation' : declared && browserMatches && !navigator.webdriver
      ? 'operator-declared-' + mode : 'unverified',
    platform: { userAgent: ua, platform: navigator.platform, maxTouchPoints: navigator.maxTouchPoints,
      webdriver: navigator.webdriver, coarse: matchMedia('(pointer: coarse)').matches,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches },
    startViewport: readViewport(), marks: [], steps: [], contexts: [], errors: [], warnings: [], blockedRequests: 0,
    notes: [
      'Direct top-level document. The local server sends no-store. Existing browser, operating-system and GPU caches may be warm.',
      'The site HTML includes an early probe. No CPU throttling. Driver identification can be masked.',
      'Input-to-copy measures the return of drawImage on the selected canvas, not the physical presentation time.',
      'Verified event pairs can be supplied by CDP. Device and browser declarations are operator statements, not attestation.',
      'Only navigation and initial positioning are scripted. Scenario actions require trusted pointer or scroll input.',
      'Physical hardware acceleration and device identity are not proven by this test.',
    ],
    status: 'running',
  }
  const mark = (name, details = {}) => report.marks.push({ name, at: now(), ...details })
  const failure = (type, detail) => report.errors.push({ at: now(), type, detail: String(detail).slice(0, 240) })
  const problem = (type, detail) => report.warnings.push({ at: now(), type, detail: String(detail).slice(0, 240) })
  const nativeFetch = window.fetch.bind(window)
  window.fetch = (value, ...args) => {
    const url = new URL(value?.url ?? value, location.href)
    if (url.origin === location.origin) return nativeFetch(value, ...args)
    report.blockedRequests++
    return Promise.resolve(new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } }))
  }
  addEventListener('click', e => {
    const a = e.target.closest?.('a[href]')
    if (a && a.protocol !== 'blob:' && a.origin !== location.origin) e.preventDefault()
  }, true)
  addEventListener('error', e => failure('page', e.message || e.target?.tagName || 'resource'), true)
  addEventListener('unhandledrejection', e => failure('rejection', e.reason?.message ?? e.reason))
  addEventListener('securitypolicyviolation', e => failure('CSP', e.violatedDirective))
  for (const level of ['error', 'warn']) {
    const original = console[level]
    console[level] = function (...args) {
      ;(level === 'error' ? failure : problem)('console', args.filter(x => typeof x === 'string').join(' '))
      return original.apply(this, args)
    }
  }

  const buttonSelector = '.docs-primary [data-stage=button] button[aria-pressed]'
  const selectSelector = '.docs-primary [data-stage=select] button[data-slot=select-trigger][role=combobox]'
  const sliderSelector = '.docs-primary [data-stage=slider] [data-slot=slider-track]'
  const themeSelector = 'button.header-button[aria-label*="mode"],button.header-button[aria-label^="切换到"]'
  const $ = selector => document.querySelector(selector)
  const theme = () => document.documentElement.classList.contains('dark') ? 'dark' : 'light'
  const stable = () => !document.documentElement.hasAttribute('data-sweep')
  const sliderValue = () => Number($('.docs-primary [data-stage=slider] [role=slider]')?.value)
  const rect = el => {
    const r = el.getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, width: r.width, height: r.height }
  }
  const visible = el => {
    if (!el?.isConnected || el.hidden) return false
    const r = rect(el), style = getComputedStyle(el)
    return r.width > 0 && r.height > 0 && r.x > 0 && r.y > 0 && r.x < innerWidth && r.y < innerHeight &&
      style.visibility !== 'hidden' && Number(style.opacity) > 0
  }
  const targetCanvas = el => el?.querySelector('canvas')
  const byContext = new WeakMap(), copies = new WeakMap(), refs = []
  const get = HTMLCanvasElement.prototype.getContext
  const draw = CanvasRenderingContext2D.prototype.drawImage
  const pending = []
  let glAttempts = 0, deletes = 0
  HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
    const result = get.call(this, kind, ...args)
    if (kind !== 'webgl2') return result
    glAttempts++
    if (!result || byContext.has(this)) return result
    const state = { id: report.contexts.length + 1, created: now(), draws: 0, copies: 0, lost: 0, restored: 0 }
    report.contexts.push(state)
    byContext.set(this, state)
    refs.push(typeof WeakRef === 'function' ? new WeakRef(result) : { deref: () => result })
    this.addEventListener('webglcontextlost', () => { state.lost++; failure('webglcontextlost', state.id) })
    this.addEventListener('webglcontextrestored', () => { state.restored++ })
    return result
  }
  if (typeof WebGL2RenderingContext === 'function') {
    const proto = WebGL2RenderingContext.prototype
    const paint = proto.drawArrays, remove = proto.deleteTexture
    proto.drawArrays = function (...args) {
      const result = paint.apply(this, args)
      const state = byContext.get(this.canvas)
      if (state && args[2] > 0) { state.draws++; state.firstDraw ??= now() }
      return result
    }
    proto.deleteTexture = function (texture) {
      const result = remove.call(this, texture)
      if (texture) deletes++
      return result
    }
  }
  CanvasRenderingContext2D.prototype.drawImage = function (source, ...args) {
    const result = draw.call(this, source, ...args)
    const context = byContext.get(source)
    if (!context?.draws) return result
    const submitted = now()
    context.copies++
    const record = copies.get(this.canvas) ?? { firstCopy: submitted, count: 0 }
    record.count++
    record.at = submitted
    record.context = context.id
    copies.set(this.canvas, record)
    if (pending.length && this.canvas === targetCanvas($(sliderSelector))) {
      for (const sample of pending.splice(0)) sample.submitted = submitted
    }
    return result
  }
  function surface(el, label) {
    const canvas = targetCanvas(el), record = copies.get(canvas)
    const state = { label, at: now(), width: canvas?.width, height: canvas?.height,
      fallback: el?.hasAttribute('data-glass-off') || !record, record: record && { ...record }, filled: 0 }
    if (canvas?.width && canvas.height && record) {
      const copy = document.createElement('canvas')
      copy.width = canvas.width
      copy.height = canvas.height
      const reader = get.call(copy, '2d', { willReadFrequently: true })
      draw.call(reader, canvas, 0, 0)
      const bytes = reader.getImageData(0, 0, copy.width, copy.height).data
      for (let i = 3; i < bytes.length; i += 4) if (bytes[i]) state.filled++
      copy.width = copy.height = 0
    }
    mark('surface', state)
    if (!state.filled || state.fallback || !visible(el)) throw Error(label + ' 未检测到可见的 WebGL2 绘制结果')
    return state
  }
  function collectGL() {
    report.glAttempts = glAttempts
    report.textureDeleteCalls = deletes
    for (const [index, ref] of refs.entries()) {
      const gl = ref.deref(), state = report.contexts[index]
      if (!gl) { state.released = true; continue }
      state.lostNow = gl.isContextLost()
      if (state.lostNow) { failure('lost-at-end', state.id); continue }
      state.error = gl.getError()
      if (state.error) failure('gl-error', state.error)
      const ext = gl.getExtension('WEBGL_debug_renderer_info')
      state.version = gl.getParameter(gl.VERSION)
      state.renderer = gl.getParameter(gl.RENDERER)
      state.unmaskedRenderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null
    }
  }
  const paints = []
  if (window.PerformanceObserver?.supportedEntryTypes?.includes('paint')) {
    const observer = new PerformanceObserver(records => {
      for (const v of records.getEntries()) paints.push({ name: v.name, start: v.startTime })
    })
    observer.observe({ type: 'paint', buffered: true })
  }
  let previous = 0
  const intervals = []
  let current = 'cold', deadline = 0, prompt = '', target = null, stopped = false
  function frames(time) {
    if (previous > 0 && time > previous) {
      const delta = time - previous
      if (delta >= 50 && intervals.length < 500) intervals.push({ at: time, ms: delta, step: current })
    }
    previous = time
    if (!stopped) requestAnimationFrame(frames)
  }
  requestAnimationFrame(frames)
  const ui = document.createElement('aside')
  ui.setAttribute('data-glass-skip', '')
  ui.style.cssText = 'position:fixed;z-index:2147483647;bottom:calc(8px + env(safe-area-inset-bottom, 0px));left:8px;right:8px;margin:auto;max-width:580px;pointer-events:none'
  const shadow = ui.attachShadow({ mode: 'open' })
  shadow.innerHTML = '<style>div{display:flex;align-items:center;gap:8px;background:#13203a;color:#fff;border:1px solid #48618e;border-radius:16px;padding:10px 12px;font:15px/1.45 -apple-system,BlinkMacSystemFont,sans-serif}span{flex:1;overflow-wrap:anywhere}button{font:inherit;white-space:nowrap;color:#153164;background:#ebf2ff;border:0;border-radius:9px;padding:9px;pointer-events:auto;cursor:pointer}button[hidden]{display:none}</style><div><span aria-live="polite"></span><button id="stop">中止</button><button id="save" hidden>保存 JSON</button></div>'
  const say = text => { prompt = text; shadow.querySelector('span').textContent = text }
  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.download = 'liquidglass-' + mode + '-' + report.started.replace(/[:.]/g, '-') + '.json'
    link.href = url
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  }
  shadow.getElementById('save').onclick = download
  function finish(error) {
    if (stopped) return
    stopped = true
    if (error) failure('run', error.message ?? error)
    try {
      if (previousTheme === null) localStorage.removeItem('liquidglass-vue-theme')
      else if (previousTheme !== undefined) localStorage.setItem('liquidglass-vue-theme', previousTheme)
    } catch {}
    try { collectGL() } catch (e) { failure('gl-inspection', e.message) }
    report.endViewport = readViewport()
    report.longFrameIntervals = intervals
    report.finished = new Date().toISOString()
    report.elapsedMs = now() - start
    report.status = report.errors.length ? 'failed' : 'passed'
    report.lastStep = current
    current = 'done'
    target = null
    shadow.getElementById('stop').hidden = true
    shadow.getElementById('save').hidden = false
    say(report.status === 'passed' ? (automated ? '桌面模拟检查通过' : '操作检查通过，请保存记录') :
      '检查未通过。' + report.errors[0].detail)
  }
  shadow.getElementById('stop').onclick = () => finish(Error('操作者中止'))
  document.addEventListener('visibilitychange', () => {
    if (!stopped && document.hidden) finish(Error('测试期间页面进入后台'))
  })
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
  const assert = (ok, text) => { if (!ok) throw Error(text) }
  async function wait(condition, ms = 15000, reason = '等待页面响应超时') {
    const until = now() + ms
    while (!stopped && now() < until) {
      const value = condition()
      if (value) return value
      await sleep(50)
    }
    throw Error(current + ' · ' + reason)
  }
  function step(name, text, el = null) {
    assert(!stopped, '测试已中断')
    current = name
    target = el
    deadline = now() + 90000
    report.steps.push({ step: name, at: now(), path: location.pathname })
    say(text)
  }
  window.__lgDevice = {
    report,
    state: () => ({ step: current, prompt, status: report.status, target: target?.isConnected ? rect(target) : null,
      viewport: readViewport(), slider: sliderValue(), deadline }),
    download,
  }
  const quantile = (values, fraction) => {
    if (!values.length) return null
    const sorted = [...values].sort((a, b) => a - b)
    const index = fraction * (sorted.length - 1), lo = Math.floor(index)
    return sorted[lo] + ((sorted[lo + 1] ?? sorted[lo]) - sorted[lo]) * (index - lo)
  }
  const eventSample = e => {
    const received = now()
    const stamp = e.timeStamp > 1e11 && performance.timeOrigin ? e.timeStamp - performance.timeOrigin : e.timeStamp
    return { type: e.type, input: e.pointerType, trusted: e.isTrusted, stamp, received }
  }
  async function interaction(name, text, el, direction = 0) {
    assert(visible(el), name + ' 控件不可见')
    step(name, text, el)
    const row = report.steps.at(-1)
    row.initial = direction ? sliderValue() : undefined
    row.retries = 0
    let id, events, from, to, done = false
    const listen = e => {
      if (!e.isTrusted || e.pointerType !== input || done) return
      const { x, y, width, height } = rect(el)
      const fraction = (e.clientX - x) / width + 0.5
      if (e.type === 'pointerdown') {
        if (id !== undefined || e.button !== 0 || Math.abs(e.clientY - y) > height / 2 + 9 || fraction < -0.05 || fraction > 1.05) return
        if (!direction && !el.contains(e.target)) return
        if (direction && !$('.docs-primary [data-stage=slider]')?.contains(e.target)) return
        id = e.pointerId
        from = fraction
        events = []
      }
      if (id === undefined || id !== e.pointerId) return
      const entry = eventSample(e)
      events.push(entry)
      if (direction) pending.push(entry)
      if (e.type === 'pointercancel') {
        id = undefined
        row.retries++
        pending.length = 0
      }
      if (e.type === 'pointerup') {
        to = fraction
        done = true
      }
    }
    const names = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']
    for (const type of names) addEventListener(type, listen, { capture: true, passive: true })
    try { await wait(() => done, 90000, '未收到对应输入的按下及抬起') }
    finally { for (const type of names) removeEventListener(type, listen, true) }
    row.events = events
    row.from = from
    row.to = to
    row.ended = now()
    target = null
    current = 'settling'
    say('正在核对操作结果…')
    if (direction) {
      const moves = events.filter(e => e.type === 'pointermove')
      assert(moves.length >= 2 && (to - from) * direction > 0.2, '请在轨道上连续拖动，不要点按')
      assert(Math.abs(from - row.initial / 100) < 0.18, '拖动没有从滑块附近开始')
      await wait(() => direction > 0 ? sliderValue() >= 75 : sliderValue() <= 25, 3000, '滑块没有到达指定值')
      await wait(() => moves.every(e => e.submitted >= e.received), 3000, '滑块未提交新的画布')
      row.final = sliderValue()
      const raw = moves.map(e => e.submitted - e.stamp)
      const validClock = raw.every(ms => ms >= -1 && ms < 30000)
      const internal = moves.map(e => e.submitted - e.received)
      row.moveToCopy = { count: moves.length, validClock, medianMs: validClock ? quantile(raw, 0.5) : null,
        p95Ms: validClock ? quantile(raw, 0.95) : null, captureToCopyMs: quantile(internal, 0.5) }
      if (!validClock) problem('clock', 'Input timestamps do not share a comparable browser clock')
      pending.length = 0
    }
  }
  function scrollHost(el) {
    let p = el.parentElement
    while (p && !(p.scrollHeight > p.clientHeight && /auto|scroll/.test(getComputedStyle(p).overflowY))) p = p.parentElement
    return p ?? document.scrollingElement
  }
  async function recycle(button) {
    const scroll = scrollHost(button), original = scroll.scrollTop
    const pre = surface(button, 'before-away')
    let leftAt = null, trusted = 0
    const io = new IntersectionObserver(entries => {
      leftAt = entries[entries.length - 1].isIntersecting ? null : now()
    })
    io.observe(button)
    const movement = e => { if (e.isTrusted) trusted++ }
    const action = touch ? 'touchmove' : 'wheel'
    addEventListener(action, movement, { capture: true, passive: true })
    try {
      step('away', '向下滚动，直到按钮完全移出上方，再停留 3 秒。')
      const before = deletes
      await wait(() => trusted > 0 && leftAt !== null && scroll.scrollTop - original >= 200 &&
        button.getBoundingClientRect().bottom <= 0, 90000, '需要真实滚动超过 200 px 并使按钮离屏')
      step('hold', '请保持页面不动，等待离屏资源回收…')
      await wait(() => leftAt !== null && now() - leftAt >= 2800 && button.getBoundingClientRect().bottom <= 0, 18000, '按钮未持续离屏')
      const away = { top: scroll.scrollTop, events: trusted, event: action, ms: now() - leftAt, deleted: deletes - before,
        count: copies.get(targetCanvas(button))?.count }
      mark('away', away)
      trusted = 0
      step('return', '向上滚动，回到播放按钮所在位置。')
      await wait(() => trusted > 0 && leftAt === null && visible(button) && scroll.scrollTop < away.top - 150,
        90000, '需要滚回原按钮')
      await wait(() => copies.get(targetCanvas(button))?.count > away.count, 12000, '返屏后未重新提交按钮画布')
      await sleep(500)
      if (!visible(button)) { center(button); await sleep(250) }
      const back = surface(button, 'reentered')
      assert(button === $(buttonSelector) && button.getAttribute('aria-pressed') === 'true' &&
        back.record.context === pre.record.context, '返屏时控件、按下状态或上下文改变')
      mark('return', { top: scroll.scrollTop, events: trusted, event: action })
    } finally {
      io.disconnect()
      removeEventListener(action, movement, true)
    }
  }
  function center(el) {
    el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
    mark('scripted-position', { path: location.pathname })
  }
  async function changeTheme(name) {
    const old = theme(), next = old === 'light' ? 'dark' : 'light'
    const button = await wait(() => $(themeSelector))
    if (!visible(button)) { center(button); await sleep(250) }
    await interaction(name, '点按右上角的主题按钮，切换到' + (next === 'dark' ? '深色。' : '浅色。'), button)
    await wait(() => theme() === next && stable(), 25000, '主题切换未完成')
    await sleep(250)
    assert(theme() === next, '主题没有保持')
    mark('theme', { old, next })
  }
  async function route(slug, selector) {
    const path = '/components/' + slug
    step('prepare-' + slug, '正在加载 ' + slug + ' 示例…')
    if (slug !== 'button') {
      const link = await wait(() => $('#docs-nav-links a[href="' + path + '"]'))
      mark('scripted-router-link', { path })
      link.click()
    }
    const el = await wait(() => location.pathname === path && stable() && $(selector), 35000, '页面或示例未加载')
    mark('DOM', { path })
    if (!visible(el)) center(el)
    await wait(() => visible(el) && copies.get(targetCanvas(el))?.count &&
      (slug === 'slider' || el.hasAttribute('data-glass-ready')), 45000, '等待 WebGL2 输出超时')
    const readyAt = now()
    if (document.fonts) await document.fonts.ready
    await sleep(300)
    if (slug !== 'button' || !visible(el)) { center(el); await sleep(250) }
    const painted = surface(el, slug)
    if (slug === 'button') {
      const nav = performance.getEntriesByType('navigation')[0]
      const scripts = performance.getEntriesByType('resource').filter(v => /\.js(?:$|\?)/.test(v.name))
      report.startup = {
        probeStartMs: start, firstButtonCopyMs: painted.record.firstCopy,
        firstButtonReadyObservedMs: readyAt, paints, navigationType: nav?.type,
        responseStartMs: nav?.responseStart, domContentLoadedMs: nav?.domContentLoadedEventEnd,
        scripts: scripts.length, jsTransferBytes: scripts.reduce((n, v) => n + (v.transferSize || 0), 0),
        scriptsWithoutTransferSize: scripts.filter(v => !v.transferSize).length,
      }
    }
    return el
  }
  async function run() {
    document.body.append(ui)
    say('正在等待按钮首次绘制…')
    if (!automated) assert(declared && browserMatches && !navigator.webdriver,
      '请从本地入口使用对应的真实浏览器开始测试')
    const button = await route('button', buttonSelector)
    const originalTheme = theme()
    report.initialTheme = originalTheme
    assert(button.getAttribute('aria-pressed') === 'false', '按钮初始状态异常')
    await interaction('play', '点按示例中的播放按钮。', button)
    await wait(() => button.getAttribute('aria-pressed') === 'true')
    await sleep(650)
    await recycle(button)
    await interaction('pause', '再次点按同一个按钮以暂停。', button)
    await wait(() => button.getAttribute('aria-pressed') === 'false')
    await sleep(320)
    await changeTheme('change')
    const select = await route('select', selectSelector)
    const overflow = () => [document.body.style.overflow, document.documentElement.style.overflow].join('|')
    const previous = overflow()
    await interaction('open', '点按配送方式选择框。', select)
    const panel = await wait(() => {
      const el = $('[data-glass-popup][data-open]:not([hidden])')
      return select.getAttribute('aria-expanded') === 'true' && el?.querySelectorAll('[role=option]').length === 3 &&
        !el.hasAttribute('data-glass-arriving') && copies.has(targetCanvas(el)) && el
    }, 35000, '选项或面板画布未就绪')
    surface(panel, 'panel')
    const choice = panel.querySelectorAll('[role=option]')[1]
    await wait(() => visible(choice) && Number(getComputedStyle(choice).opacity) > 0.95)
    await interaction('choose', '选择第二项“次日达 / Next-day delivery”。', choice)
    await wait(() => select.getAttribute('aria-expanded') === 'false' &&
      !document.querySelector('[data-glass-popup]:not([hidden]):is([data-open],[data-ending-style])') &&
      overflow() === previous && (select.textContent.includes(choice.textContent.trim()) ||
      $('.docs-primary [name=delivery]')?.value === 'express'), 10000, '选中值或弹层滚动锁未恢复')
    mark('select-closed', { focused: document.activeElement === select, unlocked: overflow() === previous })
    const slider = await route('slider', sliderSelector)
    assert(sliderValue() === 40, '滑块初始值并非 40')
    await interaction('higher', '按住滑块向右拖动至 80–90，再松开。', slider, 1)
    await sleep(450)
    surface(slider, 'after-higher')
    await interaction('lower', '按住滑块向左拖动至 10–20，再松开。', slider, -1)
    await sleep(450)
    surface(slider, 'after-lower')
    await changeTheme('restore')
    assert(theme() === originalTheme, '未恢复原主题')
    mark('complete')
    finish()
  }
  document.addEventListener('DOMContentLoaded', () => run().catch(finish), { once: true })
})()
