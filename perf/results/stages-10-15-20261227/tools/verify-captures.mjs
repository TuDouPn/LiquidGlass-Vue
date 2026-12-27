// Offline companion to verify-film.mjs. No browser or scratch files needed.
// No arguments verifies the seven final sets and writes 15/captures.json.
// Pass group names (space or comma separated) for stdout only, e.g. film-pilot.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'
import { gunzipSync } from 'node:zlib'

const root = join(import.meta.dirname, '../15')
const sets = ['visual', 'original', 'extra', 'reentry', 'routes', 'tabs', 'transitions']
const requested = process.argv.slice(2).flatMap(arg => arg.split(','))
const all = [...sets, 'film-pilot']
if (requested.some(s => !all.includes(s)) || new Set(requested).size !== requested.length) {
  throw new Error('Choose distinct groups from ' + all.join(', '))
}
// Always inspect visual first when it supplies b and/or b2 for original.
const selected = requested.length ? all.filter(s => requested.includes(s)) : sets
const read = path => JSON.parse(readFileSync(path, 'utf8'))
const hash = data => createHash('sha256').update(data).digest('hex')
const epoch = Date.UTC(2026, 11, 3, 9, 41)
const modes = { routes: '--site-routes', reentry: '--reentry', tabs: '--tabs', transitions: '--transitions' }
const flags = ['--clock-idle', '--cpu-raster', ...Object.values(modes)]
const normalize = s => s.replaceAll('\\', '/')
const report = {
  settings: { profile: 'phone', dpr: 2, epoch, waitShaders: true, patched: false },
  limits: [
    'Checks archived metadata and actual frames arguments. No browser, driver or system font identity was stored.',
    'The recorded font list uses abbreviated Unicode ranges. A 0/0 count means no FontFace objects.',
    'GL markers are not pixel hashes. A null verification means no explicit final action assertion.',
    'For replay use node perf/kit/frames.mjs with the recorded arguments and replace --dir with a fresh scratch directory.',
  ],
  totals: { scenes: 0, pairedFrames: 0, archives: 0, archivedFrames: 0, recorded: 0, recordedFrames: 0,
    reused: 0, reusedFrames: 0, noActionAssertion: 0, noFontFaces: 0, retries: 0 },
  groups: {}, fonts: [], warnings: [], errors: [],
}
const totals = report.totals
const error = (at, reason) => report.errors.push({ at, reason })
const warn = (at, reason) => report.warnings.push({ at, reason })
const check = (condition, at, reason) => { if (!condition) error(at, reason) }
const fontKeys = []
function checkFonts(rec, at) {
  const match = /^(\d+)\/(\d+)$/.exec(rec.fontsBefore)
  check(match && +match[1] === +match[2], at, 'Incomplete fonts before capture: ' + rec.fontsBefore)
  const faces = [...rec.fonts].sort()
  if (rec.fontsBefore === '0/0' && !faces.length) totals.noFontFaces++
  // frames.mjs stores "family weight status range". Family names can contain spaces.
  const keys = faces.map(face => {
    const m = /^(.+) (loaded|unloaded|loading|error)( .*)?$/.exec(face)
    if (!m) { error(at, 'Unknown font record: ' + face); return face }
    if (m[2] === 'unloaded') warn(at, 'Declared but not requested at final check: ' + face)
    if (m[2] === 'loading' || m[2] === 'error') error(at, 'Font still loading or failed at final check: ' + face)
    return m[1] + (m[3] || '')
  }).sort()
  if (match && faces.length !== +match[2]) warn(at, 'FontFace count changed during the recording')
  const id = report.fonts.findIndex(set => equal(set, faces))
  if (id >= 0) return id
  fontKeys.push(keys)
  return report.fonts.push(faces) - 1
}

// The comparison log points to the actual input directories, including ones
// shared with another group. A coincidentally equal hash alone is not reuse.
function commands(folder, name) {
  const recordings = new Map(), comparisons = new Map()
  const log = readFileSync(join(folder, 'steps.jsonl'), 'utf8').trim().split(/\r?\n/)
  for (const [i, line] of log.entries()) {
    const { tool, args, status } = JSON.parse(line)
    if (tool === 'frames') {
      if (status !== 0) { warn(name, 'Interrupted recording at steps.jsonl line ' + (i + 1)); continue }
      const dir = normalize(args[args.indexOf('--dir') + 1])
      recordings.set(dir, { line: i + 1, args })
    } else if (tool === 'pixels' && args.includes('--json')) {
      const output = normalize(args[args.indexOf('--json') + 1])
      comparisons.set(output.split('/').slice(-2).join('/'), args.map(normalize))
    }
  }
  return { recordings, comparisons }
}

let visual
for (const name of selected) {
  const folder = join(root, name)
  const { flags: opts, list, results, issues, totals: stated } = read(join(folder, 'summary.json'))
  const builds = read(join(folder, 'builds.json'))
  const { recordings, comparisons } = commands(folder, name)
  const group = report.groups[name] = {
    flags: opts, cpuRaster: opts.includes('--cpu-raster'), clockIdle: opts.includes('--clock-idle'),
    manifests: {}, scenes: {}, pairedFrames: 0, recorded: 0, reused: 0,
  }
  for (const id of ['a', 'b']) {
    const entries = Object.entries(builds[id]).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
    check(builds[id]['index.html'] && entries.every(([, v]) => /^[a-f0-9]{64}$/.test(v[1])), name, 'Invalid build ' + id)
    group.manifests[id] = hash(JSON.stringify(entries))
  }
  check(!issues.length && list.length > 0 && equal(Object.keys(results), list), name, 'Incomplete summary')
  check(list.every(slug => /^[a-z0-9-]+$/.test(slug)), name, 'Invalid slug')
  check(opts.every(o => flags.includes(o)) && new Set(opts).size === opts.length &&
    equal(opts.filter(o => Object.values(modes).includes(o)), modes[name] ? [modes[name]] : []), name, 'Unexpected recording flags')
  if (name === 'visual') visual = { group, builds, list, dirs: new Map() }
  if (name === 'original' && visual) {
    check(equal(builds.b, visual.builds.b), name, 'Candidate build differs from visual')
    check(equal(opts, visual.group.flags) && equal(list, visual.list), name, 'Candidate options or pages differ from visual')
  }
  if (!requested.length && ['visual', 'original'].includes(name)) check(list.length === 25, name, 'Expected 25 pages')
  for (const slug of list) {
    const label = name + '/' + slug
    const item = results[slug]
    const count = item.strict.total
    check(count > 0 && (name !== 'reentry' || count === 8), label, 'Unexpected frame count')
    const scene = group.scenes[slug] = { frames: count, captures: {} }
    group.pairedFrames += count
    totals.scenes++
    totals.pairedFrames += count
    const args = tag => comparisons.get(slug + '/' + tag + '.json') ?? []
    const [a, b] = args('strict')
    const dirs = { a, b }
    if (item.aa) {
      dirs.a2 = args('aa')[1]
      dirs.b2 = args('bb')[1]
      check(args('aa')[0] === a && args('bb')[0] === b, label, 'Same-build controls use different inputs')
      for (const [tag, side] of [['dual', b], ['again', dirs.b2]]) {
        const cmd = args(tag)
        check(cmd[0] === a && cmd[1] === side && cmd.includes('--also') &&
          cmd[cmd.indexOf('--also') + 1] === dirs.a2, label, 'Wrong inputs for ' + tag)
      }
    } else {
      check(!item.content.bad, label, 'Content mismatch without a second recording')
      for (const s of ['a2', 'b2']) check(!existsSync(join(folder, slug, s + '.json.gz')), label, 'Unaccounted archive ' + s)
    }
    if (args('content').length) check(args('content')[0] === a && args('content')[1] === b, label, 'Content comparison inputs changed')
    for (const [side, dir] of Object.entries(dirs)) {
      const at = label + '/' + side
      const bytes = gunzipSync(readFileSync(join(folder, slug, side + '.json.gz')))
      const rec = JSON.parse(bytes)
      const url = 'http://127.0.0.1:' + (side.startsWith('a') ? 5221 : 5222)
      const reentry = name === 'reentry'
      const expected = { url, page: slug, profile: 'phone', dpr: 2, cpuRaster: group.cpuRaster,
        epoch, reentry, rest: reentry ? 1 : 3, late: 0, patched: {}, problems: [] }
      for (const [key, value] of Object.entries(expected)) check(equal(rec[key], value), at, 'Unexpected ' + key)
      if (name !== 'film-pilot' || rec.startPath !== undefined || rec.targetPath !== undefined) {
        check(rec.targetPath?.startsWith('/') && rec.targetPath === rec.startPath, at, 'Unexpected starting route')
        if (side === 'a') scene.path = rec.targetPath
        check(rec.targetPath === scene.path, at, 'Routes differ across recordings')
      }
      check(Number.isInteger(rec.attempts) && rec.attempts >= 1 && rec.attempts <= 5, at, 'Invalid launch count')
      check(rec.verification === null || rec.verification?.ok === true, at, 'Failed action assertion')
      if (rec.verification === null) totals.noActionAssertion++
      check(rec.frames.length === count && rec.frames.every((f, i) => f.f === i && /^[a-f0-9]{32}$/.test(f.png)
        && f.canvases.every(s => /^(0|gl|\d+x\d+:[a-f0-9]{32})$/.test(s))), at, 'Invalid sequence or hashes')
      const capture = scene.captures[side] = { sha256: hash(bytes), fontsBefore: rec.fontsBefore, fontSet: checkFonts(rec, at),
        attempts: rec.attempts, actionAsserted: rec.verification !== null }
      totals.archives++
      totals.archivedFrames += count
      const key = slug + '/' + side
      if (!dir?.endsWith('/' + key)) { error(at, 'No matching comparison directory'); continue }
      if (name === 'visual') visual.dirs.set(key, dir)
      if (name === 'original' && side.startsWith('b') && visual?.dirs.has(key)) {
        const other = visual.group.scenes[slug].captures[side]
        if (dir === visual.dirs.get(key)) {
          check(other.sha256 === capture.sha256 && !!other.command, at, 'Reused archive differs or has no recorded command')
          capture.reusedFrom = 'visual/' + key
          group.reused++
          totals.reused++
          totals.reusedFrames += count
          continue
        }
        warn(at, 'Independent candidate recording despite an available visual reference')
      }
      const command = recordings.get(dir)
      if (!command && name === 'original' && side.startsWith('b') && !visual) {
        warn(at, 'Include visual to verify the external recording')
        continue
      }
      if (!command) { error(at, 'No successful frames command for this directory'); continue }
      const expectedArgs = ['--url', url, '--dir', dir, '--dpr', '2', '--pages', slug, '--wait-shaders', ...opts]
      check(equal(command.args.map(normalize), expectedArgs), at, 'Unexpected frames command at line ' + command.line)
      capture.command = command
      totals.recorded++
      group.recorded++
      totals.recordedFrames += count
      totals.retries += rec.attempts - 1
    }
    const first = scene.captures.a
    for (const [side, rec] of Object.entries(scene.captures)) {
      const at = label + '/' + side
      if (!equal(fontKeys[first.fontSet], fontKeys[rec.fontSet]) || first.fontsBefore !== rec.fontsBefore) {
        warn(at, 'Font declarations or counts differ from A. Check the font sets separately from load status.')
      }
      check(first.actionAsserted === rec.actionAsserted, at, 'Action assertion coverage differs')
    }
  }
  check(stated.pages === list.length && stated.frames === group.pairedFrames, name, 'Summary totals differ')
}
if (!requested.length) check(totals.recorded + totals.reused === totals.archives &&
  totals.recordedFrames + totals.reusedFrames === totals.archivedFrames, 'all', 'Unverified capture provenance')
report.ok = !report.errors.length
const json = JSON.stringify(report, null, 2)
if (requested.length) console.log(json)
else {
  writeFileSync(join(root, 'captures.json'), json + '\n')
  console.log('15/captures.json', totals, report.warnings, report.errors)
}
if (!report.ok) process.exitCode = 1
