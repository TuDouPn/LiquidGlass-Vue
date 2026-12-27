// Run from the repository root. Use a dedicated machine slot outside timing runs.
import { mkdirSync, appendFileSync, writeFileSync, existsSync, readFileSync, copyFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { spawn } from 'node:child_process'
import { join } from 'node:path'

const out = 'perf/results/overall-vue-090-react-404-20261226/visual'
const scratch = 'perf/out/p9/vis'
const a = 'http://127.0.0.1:5221'
const b = 'http://127.0.0.1:5222'
const [mode, pages, label = ''] = process.argv.slice(2)
const read = file => JSON.parse(readFileSync(file, 'utf8'))
const save = (file, obj) => writeFileSync(join(out, file + '.json'), JSON.stringify(obj, null, 2) + '\n')
if (!/^(main|return|routes|checks|compare|repeat)$/.test(mode) || !/^[a-z0-9-]*$/.test(label)) throw Error('Unknown mode or label')
mkdirSync(out, { recursive: true })
const errors = []
async function run(task, script, args, allowDiff = false) {
  const start = Date.now()
  const log = join(out, task + '.log')
  const options = ['perf/kit/' + script + '.mjs', ...args]
  console.log('node', ...options)
  appendFileSync(log, 'node ' + options.join(' ') + '\n')
  const child = spawn(process.execPath, options, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
  child.stdout.on('data', buf => { appendFileSync(log, buf); process.stdout.write(buf) })
  child.stderr.on('data', buf => { appendFileSync(log, buf); process.stderr.write(buf) })
  const code = await new Promise((resolve, reject) => child.on('close', resolve).on('error', reject))
  const sec = (Date.now() - start) / 1000
  console.log(task, code, sec)
  const diff = allowDiff && code === 1 && existsSync(args.at(-1)) && read(args.at(-1)).different > 0
  appendFileSync(join(out, 'tasks.jsonl'), JSON.stringify({ task, options, start: new Date(start), sec, code, diff }) + '\n')
  if (code && !diff || code === null) {
    errors.push({ task, code })
    if (script === 'frames') throw Error('Recording failed ' + task + ' code=' + code)
  }
}
if (mode === 'checks') {
  const tasks = [
    ['glass'], ['controls'], ['tabs'], ['transitions'],
    ['visibility', a, '--baseline', '--out', out + '/visibility-a.json'],
    ['visibility', b, '--out', out + '/visibility-b.json'],
    ['visibility-components', out + '/visibility-components.json'],
    ['reentry', b, out + '/reentry.json'],
    ['site-routes', '--url', b],
  ]
  for (const [name, ...args] of tasks) {
    const key = name === 'visibility' ? name + (args[0] === a ? '-a' : '-b') : name
    if (pages && !pages.split(',').includes(key)) continue
    await run('check-' + key + label, 'check-' + name, args)
  }
} else {
  const defaults = { main: 'select,slider,button,tabs,switch,checkbox,radio', return: 'button,select,slider,tabs', routes: 'button,select,changelog,components,home' }
  const group = ['compare', 'repeat'].includes(mode) ? label || 'main' : mode
  const list = pages || defaults[group]
  if (!defaults[group] || !/^[a-z0-9,-]+$/.test(list)) throw Error('Unknown group or pages')
  const names = list.split(',').map(page => page + '@2x')
  const dir = side => join(scratch, group, side)
  const flags = { main: [], return: ['--reentry'], routes: ['--site-routes', '--clock-idle'] }[group]
  const empty = '300x150:' + createHash('sha256').update(Buffer.alloc(300 * 150 * 4)).digest('hex').slice(0, 32)
  async function record(side) {
    const task = group + '-' + side
    const missing = names.filter(name => !existsSync(join(dir(side), name, 'frames.json'))).map(name => name.split('@')[0])
    if (missing.length) await run(task, 'frames', ['--url', side.startsWith('a') ? a : b, '--dir', dir(side), '--pages', missing.join(','), '--dpr', '2', '--wait-shaders', ...flags])
    mkdirSync(join(out, 'hashes', task), { recursive: true })
    const summary = {}
    for (const name of names) {
      const file = join(dir(side), name, 'frames.json')
      const { frames, fontsBefore, problems, verification, late, attempts } = read(file)
      copyFileSync(file, join(out, 'hashes', task, name + '.json'))
      const changes = new Set(frames.map(f => f.canvases.join('|'))).size
      const screenshots = new Set(frames.map(f => f.png)).size
      summary[name] = { count: frames.length, changes, screenshots, fontsBefore, problems, verification, late, attempts }
      if (problems.length || late || !frames.length || verification?.ok === false) errors.push({ task, name, problems, late })
    }
    save(task + '-summary', summary)
  }
  async function pixels(x, y, name, extra = []) {
    await run(group + '-' + name, 'pixels', [dir(x), dir(y), ...extra, '--json', join(out, group + '-' + name + '.json')], true)
  }
  if (mode === 'repeat') {
    await record('a2')
    await record('b2')
    await pixels('a', 'a2', 'aa')
    await pixels('b', 'b2', 'bb')
    await pixels('a', 'b', 'dual', ['--also', dir('a2'), '--empty-placeholders'])
    await pixels('a', 'b2', 'repeat', ['--also', dir('a2'), '--empty-placeholders'])
  } else {
    if (mode !== 'compare') { await record('a'); await record('b') }
    await pixels('a', 'b', 'strict')
    await pixels('a', 'b', 'content', ['--empty-placeholders'])
    const summary = {}
    for (const name of names) {
      const [x, y] = ['a', 'b'].map(side => read(join(dir(side), name, 'frames.json')).frames)
      const screens = [], drawings = [], placeholders = []
      for (const [i, f] of x.entries()) {
        const g = y[i]
        if (f.png !== g?.png) screens.push(i)
        const diff = []
        for (let j = 0; j < Math.max(f.canvases.length, g?.canvases.length || 0); j++) {
          const c = f.canvases[j], d = g?.canvases[j]
          if (c === d) continue
          if (c === empty && d === '0') { placeholders.push([i, j]); continue }
          diff.push(j)
        }
        if (diff.length) drawings.push([i, ...diff])
      }
      summary[name] = { framesA: x.length, framesB: y.length, pngHashChanges: screens, changedCanvasesByFrame: drawings, emptyTransitions: placeholders.length }
    }
    save(group + '-diffs', summary)
  }
}
if (errors.length) { console.error(errors); process.exitCode = 1 }
