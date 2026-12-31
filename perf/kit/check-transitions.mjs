// Functional checks only. A synthetic completion gate holds real WebGL programs pending.
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build, preview } from 'vite'
import { launch, openTab, PHONE } from '../lib/cdp.mjs'

async function exercise(effect, test) {
  const { gatherPage, leanPage, pullPage, sweepFrom, sweepPage, sweepPageForNavigation } = window.effects
  const check = (ok, message) => { if (!ok) throw new Error(effect + ' ' + test + ' / ' + message) }
  const next = () => new Promise(requestAnimationFrame)
  // Chrome can deliver the emulated viewport's initial resize after load.
  // Let it paint once before starting a gesture that cancels on resize.
  await next()
  await next()
  const until = async (ready, message) => {
    const start = performance.now()
    while (!ready()) {
      check(performance.now() - start < 12000, message)
      await next()
    }
  }
  const button = document.querySelector('button')
  const options = sweepFrom(button, 'center')
  const clean = () => !button.inert && !document.querySelector('[data-sweep], [data-sweep-band], [data-sweep-kept], [data-sweep-unnamed], [data-glass-gather]')
  const contexts = new Set()
  const complete = new Set()
  const linked = new Map()
  const violations = []
  let held = true
  let polls = 0
  let failures = 0
  let draws = 0
  const get = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
    if (test === 'no-gl' && kind.startsWith('webgl')) return null
    const gl = get.call(this, kind, ...args)
    if (!kind.startsWith('webgl') || !gl || contexts.has(gl)) return gl
    contexts.add(gl)
    const extension = gl.getExtension.bind(gl)
    const khr = extension('KHR_parallel_shader_compile')
    const status = khr?.COMPLETION_STATUS_KHR ?? 0x91b1
    gl.getExtension = name => {
      if (name !== 'KHR_parallel_shader_compile') return extension(name)
      if (test === 'no-khr') return null
      return khr ?? { COMPLETION_STATUS_KHR: status }
    }
    const link = gl.linkProgram.bind(gl)
    gl.linkProgram = program => {
      linked.set(program, gl)
      link(program)
    }
    const parameter = gl.getProgramParameter.bind(gl)
    gl.getProgramParameter = (program, name) => {
      if (name === status) {
        polls++
        if (held || (khr && !parameter(program, name))) return false
        complete.add(program)
        return true
      }
      if (name === gl.LINK_STATUS) {
        if (test === 'no-khr' ? held : !complete.has(program)) violations.push('early LINK_STATUS')
        if (test === 'failure') {
          failures++
          return false
        }
      }
      return parameter(program, name)
    }
    const shader = gl.getShaderParameter.bind(gl)
    gl.getShaderParameter = (s, name) => {
      if (held && name === gl.COMPILE_STATUS) violations.push('early COMPILE_STATUS')
      return shader(s, name)
    }
    for (const method of ['getAttribLocation', 'getUniformLocation', 'useProgram']) {
      const original = gl[method].bind(gl)
      gl[method] = (program, ...args) => {
        if (program && (test === 'no-khr' ? held : !complete.has(program))) violations.push('early ' + method)
        return original(program, ...args)
      }
    }
    const draw = gl.drawArrays.bind(gl)
    gl.drawArrays = (...args) => {
      if (held) violations.push('early draw')
      if (gl.canvas.hasAttribute(effect === 'gather' ? 'data-glass-gather' : 'data-sweep-band')) draws++
      draw(...args)
    }
    return gl
  }

  const loseContext = async () => {
    const target = [...linked.values()].find(gl => (gl instanceof WebGLRenderingContext) === (effect === 'band'))
    const lose = target?.getExtension('WEBGL_lose_context')
    check(lose, 'missing context loss extension')
    lose.loseContext()
    await until(() => target.isContextLost(), 'context not lost')
    await next()
  }

  const release = async () => {
    if (test !== 'no-khr') {
      await until(() => polls > 0, 'never polled KHR')
      await next()
      check(draws === 0, 'drew before completion')
    }
    if (test === 'loss') await loseContext()
    if (test !== 'timeout') held = false
  }

  const unavailable = ['reduce', 'no-gl', 'no-vt'].includes(test)
  if (test === 'no-vt') document.startViewTransition = undefined
  if (test === 'reduce' || test === 'no-gl') {
    check(gatherPage(options.at) === null && leanPage(options.at) === null, 'gather should decline')
  }
  if (effect === 'gather') {
    if (test === 'delay') {
      // Let go of a slide before the field can draw. The next press can reuse its link.
      button.setAttribute('data-glass-value', '80')
      const detach = pullPage(button, 'center')
      button.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
      await until(() => document.querySelector('[data-glass-gather]'), 'missing pull')
      button.setAttribute('data-glass-value', '0')
      button.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight' }))
      await until(clean, 'early release leaked its lean')
      detach()
      button.removeAttribute('data-glass-value')
    }
    const end = gatherPage(options.at)
    check(end, 'gather should accept')
    // Take over a pending run, cancel it, then release the next one while still linking.
    const cancelled = leanPage(options.at)
    check(cancelled, 'missing lean')
    cancelled.lean(1)
    cancelled.end()
    check(clean(), 'cancelled lean stayed on screen')
    const live = leanPage(options.at)
    check(live, 'missing second lean')
    end()
    live.lean(0.7)
    live.ripple(0.2, 0.8)
    await release()
    if (test === 'delay' || test === 'no-khr') {
      await until(() => draws > 0, 'lean did not render')
      live.still()
      dispatchEvent(new Event('scroll'))
      check(live.canvas.isConnected, 'fixed lean ended on scroll')
      live.end()
      const before = draws
      check(gatherPage(options.at), 'repeated gather declined')
      await until(() => draws > before && clean(), 'gather did not render and finish')
      check(linked.size === 1, 'relinked a reusable gather program')
    } else {
      await until(clean, 'failed gather leaked its canvas')
      check(!draws, 'failed gather drew')
    }
    live.end()
  } else {
    const changes = []
    const start = (work, navigation = false) => {
      const invoke = navigation ? sweepPageForNavigation : sweepPage
      const change = () => {
        changes.push('change')
        document.querySelector('h1').textContent = 'Next ' + changes.length
      }
      const accepted = invoke({ ...options, work, change, tune: { look: effect, gather: 90, snap: 80, run: 400 } })
      // Match application call sites. A declined turn must leave the update to its caller.
      if (!accepted) work.then(change, () => {})
      return accepted
    }
    button.focus()
    const work = Promise.withResolvers()
    const accepted = start(work.promise)
    check(accepted === !unavailable, 'unexpected acceptance')
    if (!unavailable) {
      check(!sweepPage({ ...options, work: Promise.resolve(), change: () => changes.push('busy') }), 'accepted overlapping turn')
      if (test === 'delay') {
        work.reject(new Error('intentional cancellation'))
        await until(clean, 'rejected work left the page locked')
        check(!changes.length, 'changed on rejection')
        check(start(Promise.resolve()), 'retry declined')
      }
      await release()
    }
    if (test !== 'delay') {
      await next()
      check(!changes.length, 'changed before work completed')
      work.resolve()
    }
    if (test === 'loss-after-change') {
      await until(() => changes.length && draws > 0, 'never drew the new page')
      await loseContext()
    }
    await until(() => changes.length && clean(), 'page did not turn or unlock')
    if (test === 'delay' || test === 'no-khr') {
      check(draws > 0, 'effect did not render')
      if (effect === 'wave') check(linked.size === 4, 'expected all four wave programs')
      const count = linked.size
      const before = draws
      check(start(Promise.resolve(), true), 'second turn declined')
      await until(() => changes.length === 2 && draws > before, 'navigation did not render')
      dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      await until(clean, 'navigation left overlays')
      check(linked.size === count, 'relinked reusable programs')
    }
    await next()
    await next()
    const turns = ['delay', 'no-khr'].includes(test) ? 2 : 1
    check(changes.length === turns && changes.every(value => value === 'change'), 'wrong change count ' + changes)
    check(document.activeElement === button, 'focus not restored')
  }
  if (test === 'failure') check(failures > 0, 'link failure not exercised')
  check(clean(), 'stale transition markup')
  check(!violations.length, violations.join(', '))
  for (const gl of contexts) if (!gl.isContextLost()) check(gl.getError() === gl.NO_ERROR, 'WebGL error')
}

const outDir = mkdtempSync(join(tmpdir(), 'transitions-check-'))
const config = { root: resolve('perf/fixtures/check-transitions'), configFile: false, logLevel: 'error', build: { outDir } }
let browser, server
try {
  await build(config)
  server = await preview({ ...config, preview: { host: '127.0.0.1', port: 0 } })
  browser = await launch()
  const tab = await openTab(browser, { phone: { ...PHONE, dpr: 2 } })
  const errors = []
  tab.on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.exception?.description ?? e.exceptionDetails.text))
  tab.on('Runtime.consoleAPICalled', e => {
    if (e.type === 'error') errors.push(e.args.map(a => a.value))
  })
  for (const effect of ['gather', 'band', 'wave']) {
    const tests = ['delay', 'no-khr', 'failure', 'loss']
    if (effect !== 'gather') tests.push('loss-after-change')
    if (effect === 'wave') tests.push('timeout', 'no-gl', 'no-vt', 'reduce')
    for (const test of tests) {
      // Fresh modules and contexts per case, including the negative capability caches.
      await tab.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: test === 'reduce' ? 'reduce' : 'no-preference' }] })
      await tab.goto(server.resolvedUrls.local[0] + '?' + effect + '-' + test)
      await tab.evaluate('(' + exercise + ')(' + JSON.stringify(effect) + ',' + JSON.stringify(test) + ')')
      assert.deepEqual(errors, [])
      console.log(effect, test, 'OK')
    }
  }
} finally {
  await browser?.close()
  await server?.close()
  rmSync(outDir, { recursive: true, force: true })
}
