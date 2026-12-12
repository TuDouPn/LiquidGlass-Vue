// Build the site, measure it the way the upstream kit does, and write the summary the
// site shows at /#/perf.
//
//   node perf/publish.mjs
//
// PERF_SKIP_BUILD=1, PERF_SKIP_MEASURE=1 and PERF_SKIP_FRAMES=1 resume a partial run.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PAGES } from './kit/pages.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const port = Number(process.env.PERF_PORT ?? 5221)
const url = `http://127.0.0.1:${port}`
const framePages = 'button,card,menu,slider'
const node = process.execPath

function git(args) {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' })
  return (result.stdout ?? '').trim()
}

function run(args, { allowFail = false, cwd = root } = {}) {
  return new Promise((resolve) => {
    const child = spawn(node, args, { cwd, stdio: 'inherit' })
    child.on('exit', (code) => {
      const status = code ?? 1
      if (status && !allowFail) {
        console.error(`\nfailed (${status}): node ${args.join(' ')}`)
        process.exit(status)
      }
      resolve(status)
    })
  })
}

function capture(args) {
  return new Promise((resolve) => {
    const child = spawn(node, args, { cwd: root })
    let out = ''
    child.stdout.on('data', (chunk) => {
      out += chunk
      process.stdout.write(chunk)
    })
    child.stderr.on('data', (chunk) => {
      out += chunk
      process.stderr.write(chunk)
    })
    child.on('exit', (code) => resolve({ code: code ?? 1, out: out.trim() }))
  })
}

async function waitForServer(child) {
  for (let i = 0; i < 50; i++) {
    try {
      const response = await fetch(url)
      if (response.ok) return
    } catch {}
    if (child.exitCode !== null) throw new Error('the static server exited before the site answered')
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error(`nothing answered on ${url}`)
}

function num(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function pageRow(slug, run, limit, error) {
  const measures = run?.measures
  const pictures = measures ? (measures['load.dd'] ?? 0) + (measures['motion.dd'] ?? 0) : null
  const uploads = measures ? (measures['load.uploads'] ?? 0) + (measures['motion.uploads'] ?? 0) : null
  return {
    slug,
    path: PAGES.find((page) => page.slug === slug)?.path ?? '',
    ok: !error,
    error: error ?? null,
    pictures,
    uploads,
    contexts: num(measures?.['ctx.live']),
    depth: num(measures?.['ctx.depth']),
    lateFrames: num(measures?.['motion.late']),
    gapP95: num(measures?.['motion.gapP95']),
    inputToFrame: num(measures?.['input.toFrame']),
    glErrors: num(measures?.['errors.gl']),
    consoleErrors: num(measures?.['errors.console']),
    ...(run?.verification?.ok ? { verified: true, samples: 1 } : {}),
    limit: limit ?? null,
  }
}

const skipBuild = process.env.PERF_SKIP_BUILD === '1'
const skipMeasure = process.env.PERF_SKIP_MEASURE === '1'
const skipFrames = process.env.PERF_SKIP_FRAMES === '1'

if (!skipBuild) {
  await run([path.join(root, 'node_modules/vite/bin/vite.js'), 'build'])
  const checked = await capture(['scripts/verify-static-build.mjs'])
  if (checked.code) process.exit(checked.code)
}

const server = spawn(node, ['perf/lib/serve.mjs', 'dist', String(port)], { cwd: root, stdio: 'inherit' })
try {
  await waitForServer(server)
  if (!skipMeasure) {
    await run(['perf/kit/measure.mjs', '--url', url, '--pages', 'all', '--dpr', '2', '--runs', '1', '--cpu', '6', '--out', 'perf/out/measure'])
    await run(['perf/kit/budget.mjs', '--from', 'perf/out/measure/base', '--write'])
  }
  if (!skipFrames) {
    await run(['perf/kit/frames.mjs', '--url', url, '--dir', 'perf/out/frames-a', '--pages', framePages, '--dpr', '2'])
    await run(['perf/kit/frames.mjs', '--url', url, '--dir', 'perf/out/frames-b', '--pages', framePages, '--dpr', '2'])
    await run(['perf/kit/pixels.mjs', 'perf/out/frames-a', 'perf/out/frames-b', '--json', 'perf/out/pixels.json'], { allowFail: true })
  }
} finally {
  server.kill()
}

const measureDir = path.join(root, 'perf/out/measure/base')
const budget = existsSync(path.join(root, 'perf/budget.json')) ? JSON.parse(readFileSync(path.join(root, 'perf/budget.json'), 'utf8')) : { pages: {} }
const measured = new Map()
if (existsSync(measureDir)) {
  for (const file of readdirSync(measureDir)) {
    const match = file.match(/^(.+)@2x-00\.json$/)
    if (!match) continue
    const run = JSON.parse(readFileSync(path.join(measureDir, file), 'utf8'))
    if (match[1] === 'search' && run.verification?.ok !== true) continue
    measured.set(match[1], run)
  }
}
const pages = PAGES.map((page) => pageRow(
  page.slug,
  measured.get(page.slug),
  budget.pages?.[`${page.slug}@2x`] ?? null,
  measured.has(page.slug) ? null : page.slug === 'search' ? '未验证搜索输入及结果' : '这次没有采到',
))

let pixels = []
const pixelPath = path.join(root, 'perf/out/pixels.json')
if (existsSync(pixelPath)) {
  const raw = JSON.parse(readFileSync(pixelPath, 'utf8'))
  pixels = raw.pages.map((page) => ({
    name: page.name,
    restFrames: page.rest.frames,
    restBad: page.rest.bad,
    restPixels: page.rest.pixels,
    restCanvases: page.rest.canvases,
    motionFrames: page.motion.frames,
    motionBad: page.motion.bad,
    motionPixels: page.motion.pixels,
    motionCanvases: page.motion.canvases,
    first: page.rest.first ?? page.motion.first ?? null,
  }))
}

const staticLog = spawnSync(node, ['scripts/verify-static-build.mjs'], { cwd: root, encoding: 'utf8' })
const report = {
  generatedAt: new Date().toISOString(),
  commit: git(['rev-parse', '--short', 'HEAD']),
  dirty: git(['status', '--porcelain']).length > 0,
  profile: 'phone 393×780 · touch · CPU ×6 · dpr 2',
  host: `${os.platform()} ${os.release()} · ${os.cpus()[0]?.model ?? ''}`.trim(),
  runs: 1,
  framePages: framePages.split(','),
  staticBuild: { ok: staticLog.status === 0, detail: (staticLog.stdout || staticLog.stderr || '').trim() },
  pages,
  pixels,
}
mkdirSync(path.join(root, 'src/site'), { recursive: true })
writeFileSync(path.join(root, 'src/site/perf-report.ts'), `// Generated by npm run perf. Do not edit by hand.
import type { PerfReport } from './perf-types'

export const perfReport = ${JSON.stringify(report, null, 2)} satisfies PerfReport
`)
const missed = pages.filter((page) => !page.ok).length
const pixelBad = pixels.filter((page) => page.restBad || page.motionBad || page.restCanvases || page.motionCanvases).length
console.log(`\nreport: ${pages.length - missed}/${pages.length} pages measured, ${pixelBad} pixel page(s) differ`)
