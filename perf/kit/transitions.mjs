// Production builds of the same page. Each fresh Chrome launch plays two complete turns.
//   node perf/kit/transitions.mjs build perf/out/transitions/a a58f2a8
//   node perf/kit/transitions.mjs build perf/out/transitions/b
//   node perf/kit/transitions.mjs ab perf/out/turns wave band gather warm
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'vite'
import { launch, openTab, PHONE, sleep } from '../lib/cdp.mjs'
import { compare } from './stats.mjs'

const [mode, out, ...cases] = process.argv.slice(2)
if (mode === 'build') {
  const files = new Map(['sweep', 'gather', 'wave-renderer', 'gpu'].map(name => {
    const file = 'src/components/upstream/glass-' + name + '.ts'
    return [resolve(file).replaceAll('\\', '/'), file]
  }))
  const loaded = new Set()
  const baseline = {
    name: 'base-transitions', enforce: 'pre',
    load(id) {
      if (!cases[0] || !files.has(id)) return
      loaded.add(id)
      return execFileSync('git', ['show', cases[0] + ':' + files.get(id)], { encoding: 'utf8' })
    },
  }
  await build({ root: 'perf/fixtures/transitions', configFile: false, plugins: [baseline],
    build: { outDir: resolve(out), emptyOutDir: false } })
  if (cases[0]) assert.equal(loaded.size, files.size)
  process.exit(0)
}

// Inject only for timings. A draw counts after the call returns, on the visible
// overlay's default framebuffer. Blur passes and the Band's lean are excluded.
function probe(id) {
  const target = id === 'gather' ? 'data-glass-gather' : 'data-sweep-band'
  const contexts = new Map()
  const results = []
  let current, started, canvas
  const clock = () => performance.now()
  const fresh = () => ({ contextMs: 0, submitMs: 0, statusMs: 0, statusMax: 0, gapMax: 0, links: 0, statuses: 0, polls: 0 })
  const warmup = fresh()
  const get = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
    if (!kind.startsWith('webgl')) return get.call(this, kind, ...args)
    const t = clock()
    const gl = get.call(this, kind, ...args)
    const elapsed = clock() - t
    if (!gl || contexts.has(gl)) return gl
    const info = { links: 0 }
    contexts.set(gl, info)
    const sample = current ?? warmup
    sample.contextMs += elapsed
    let fb = null
    const bind = gl.bindFramebuffer
    gl.bindFramebuffer = function (slot, buffer) {
      if (slot === gl.FRAMEBUFFER || slot === gl.DRAW_FRAMEBUFFER) fb = buffer
      return bind.call(this, slot, buffer)
    }
    const draw = gl.drawArrays
    gl.drawArrays = function (...a) {
      const result = draw.apply(this, a)
      if (current && !fb && this.canvas.isConnected && this.canvas.hasAttribute(target)) {
        if (!canvas) {
          canvas = this.canvas
          current.toDraw = clock() - started
          current.api = kind
        }
        current.draws++
      }
      return result
    }
    for (const key of ['getProgramParameter', 'getShaderParameter', 'compileShader', 'linkProgram']) {
      const original = gl[key]
      gl[key] = function (...a) {
        const before = clock()
        const result = original.apply(this, a)
        const ms = clock() - before
        const sample = current ?? warmup
        if (key === 'compileShader' || key === 'linkProgram') {
          sample.submitMs += ms
          if (key === 'linkProgram') { sample.links++; info.links++ }
        } else {
          if (a[1] === gl.LINK_STATUS || a[1] === gl.COMPILE_STATUS) sample.statuses++
          else sample.polls++
          sample.statusMs += ms
          sample.statusMax = Math.max(sample.statusMax, ms)
        }
        return result
      }
    }
    return gl
  }
  let last = clock()
  function frame() {
    const now = clock()
    const sample = current ?? warmup
    sample.gapMax = Math.max(sample.gapMax, now - last)
    last = now
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  new MutationObserver(() => {
    if (!current || !canvas || canvas.isConnected) return
    current.total = clock() - started
    current.animation = current.total - current.toDraw
    results.push(current)
    current = canvas = null
  }).observe(document, { childList: true, subtree: true })
  window.transitionProbe = {
    start() { current = { ...fresh(), draws: 0, changes: 0 }; started = clock() },
    change() { current.changes++; current.toChange = clock() - started },
    returned() { current.sync = clock() - started },
    warmReady: () => [...contexts].some(([gl, info]) => gl.canvas.hasAttribute(target) && info.links >= 4),
    results, warmup,
    errors: () => [...contexts.keys()].map(gl => gl.getError()).filter(code => code !== 0),
  }
}

async function measure(id, side, round) {
  const browser = await launch()
  try {
    const tab = await openTab(browser, { phone: { ...PHONE, dpr: 2 }, inject: ['(' + probe + ')(' + JSON.stringify(id) + ')'] })
    const log = []
    await tab.send('Log.enable')
    tab.on('Log.entryAdded', ({ entry }) => { if (/warning|error/.test(entry.level)) log.push(entry.text) })
    tab.on('Runtime.consoleAPICalled', e => { if (/warning|error/.test(e.type)) log.push(e.args.map(a => a.value ?? a.description)) })
    tab.on('Runtime.exceptionThrown', e => log.push(e.exceptionDetails.exception?.description ?? e.exceptionDetails.text))
    await tab.throttle(6)
    await tab.goto('http://127.0.0.1:' + (side === 'a' ? 5221 : 5222) + '/components/' + id)
    await tab.waitFor('window.transitionStats && document.fonts.status === "loaded"')
    if (id === 'warm') await tab.waitFor('transitionProbe.warmReady()')
    await sleep(id === 'warm' ? 1500 : 450)
    const viewport = await tab.evaluate('[innerWidth, innerHeight, devicePixelRatio]')
    assert.deepEqual(viewport, [393, 780, 2])
    const warmup = await tab.evaluate('transitionProbe.warmup')
    for (const n of [1, 2]) {
      const point = await tab.evaluate('(() => { const r = document.querySelector("button").getBoundingClientRect(); return [r.x+r.width/2, r.y+r.height/2] })()')
      await tab.touch('touchStart', ...point)
      await sleep(55)
      await tab.touch('touchEnd')
      await tab.waitFor('transitionProbe.results.length === ' + n + ' && !document.querySelector("[data-sweep], [data-sweep-band], [data-glass-gather], button[inert]")')
      const state = await tab.evaluate('({...transitionStats, alt:document.body.classList.contains("alt")})')
      assert.deepEqual(state, { calls: n, accepted: n, changes: id === 'gather' ? 0 : n, alt: n === 1 && id !== 'gather' })
      await sleep(300)
    }
    const [first, repeat] = await tab.evaluate('transitionProbe.results')
    for (const run of [first, repeat]) {
      assert.ok(run.draws > 1 && run.animation > 0)
      assert.equal(run.api, id === 'band' ? 'webgl' : 'webgl2')
      assert.equal(run.changes, id === 'gather' ? 0 : 1)
    }
    const errors = await tab.evaluate('transitionProbe.errors()')
    assert.deepEqual(errors, [])
    assert.deepEqual(log, [])
    return { id, side, round, viewport, warmup, first, repeat, errors, log }
  } finally {
    await browser.close()
  }
}

assert.ok(['a', 'b', 'ab'].includes(mode) && cases.length)
assert.ok(cases.every(id => ['wave', 'band', 'gather', 'warm'].includes(id)))
const sides = mode === 'ab' ? ['a', 'b'] : [mode]
mkdirSync(out, { recursive: true })
const servers = sides.map(side => spawn(process.execPath, ['perf/lib/serve.mjs', 'perf/out/transitions/' + side,
  side === 'a' ? '5221' : '5222'], { windowsHide: true, stdio: 'inherit' }))
try {
  await sleep(500)
  assert.ok(servers.every(p => p.exitCode === null))
  for (const id of cases) {
    const rows = []
    for (let round = 0; round < (mode === 'ab' ? 4 : 1); round++) {
      for (const side of round % 2 ? [...sides].reverse() : sides) {
        const row = await measure(id, side, round)
        rows.push(row)
        const { gapMax, sync, toDraw, statusMs } = row.first
        console.log(id, round, side, { gapMax, sync, toDraw, statusMs })
      }
    }
    const comparison = {}
    if (mode === 'ab') for (const phase of ['warmup', 'first', 'repeat']) {
      const samples = side => rows.filter(r => r.side === side).map(r => r[phase])
      comparison[phase] = compare(samples('a'), samples('b'))
    }
    writeFileSync(resolve(out, id + '.json'), JSON.stringify({ rows, comparison }, null, 2) + '\n')
  }
} finally {
  for (const server of servers) server.kill()
}
