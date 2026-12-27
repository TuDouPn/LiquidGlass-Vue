// Run from the repository root after preparing p9/base and p9/current.
// Never overlap a timing job with another browser, a build, or a recording.
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { resolve, relative, join } from 'node:path'
import { mkdirSync, readFileSync, writeFileSync, cpSync, existsSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import assert from 'node:assert/strict'
const output = fileURLToPath(new URL('.', import.meta.url))
const tmp = resolve('perf/out/p9')
const sides = ['base', 'current']
const urls = ['http://127.0.0.1:5221','http://127.0.0.1:5222']
const kit = id => resolve('perf/kit', id + '.mjs')
const sha = buf => createHash('sha256').update(buf).digest('hex')
const out = name => join(output, name)
const save = (name, obj) => writeFileSync(out(name), JSON.stringify(obj, null, 2) + '\n')
const children = []
async function run(script, args = [], cwd = process.cwd(), diff = false) {
  console.log(new Date().toISOString(), relative(process.cwd(), script), ...args)
  const proc = spawn(process.execPath, [script, ...args], { cwd, stdio: 'inherit', windowsHide: true })
  const code = await new Promise((ok, fail) => proc.once('error', fail).once('close', ok))
  if (diff && code === 1 && existsSync(args.at(-1)) && JSON.parse(readFileSync(args.at(-1))).different > 0) return
  assert.equal(code, 0, 'Failed ' + script + ' ' + args)
}
async function serve(folder, port, gzip) {
  const proc = spawn(process.execPath, ['perf/lib/serve.mjs',folder, String(port), ...(gzip ? ['--gzip'] : [])],
    { stdio:'inherit', windowsHide: true })
  children.push(proc)
  await sleep(650)
  assert.equal(proc.exitCode, null)
  const entry = await fetch('http://127.0.0.1:' + port + '/')
  assert.equal(sha(await entry.bytes()), sha(readFileSync(join(folder,'index.html'))))
}
function inventory(folder) {
  const files = readdirSync(folder, {recursive:true, withFileTypes:true}).filter(f=>f.isFile())
  const list = files.map(f=>relative(folder,join(f.parentPath,f.name)).replaceAll('\\','/')).sort()
  return Object.fromEntries(list.map(k=>{
    const buf = readFileSync(join(folder,k))
    return [k, [buf.length, sha(buf)]]
  }))
}
const groups = { 'first-glass':'first', transitions:'transitions', tabs:'tabs' }
async function fixtures() {
  for (const [name, folder] of Object.entries(groups)) {
    for (const [index, root] of sides.entries()) {
      const cwd = join(tmp, root)
      cpSync('perf/fixtures/' + name, join(cwd,'perf/fixtures',name), {recursive:true})
      await run(kit(name), ['build',join(tmp,folder,index?'b':'a')], cwd)
    }
  }
  const hash = {}
  for (const dir of [...sides.flatMap(s=>['src','dist','dist-lib'].map(d=>s+'/'+d)),
    ...Object.values(groups).flatMap(d=>[d+'/a',d+'/b']), ...['a','b','c'].map(x=>'cross/dist-'+x)]) {
    hash[dir] = inventory(join(tmp, dir))
  }
  assert.deepEqual(hash['current/src'], inventory('src'))
  assert.deepEqual(hash['current/dist'], inventory('dist'))
  save('artifacts.json', hash)
}
// Existing runners normally start from a phase-specific directory. Only
// redirect their servers and imports, keeping their timing probes unchanged.
async function isolated(name, pages) {
  const dir = groups[name]
  const script = join(tmp, name + '-ab.mjs')
  const source = readFileSync(kit(name),'utf8').replaceAll("'../lib/", "'../../lib/")
    .replaceAll("'./stats.mjs'", "'../../kit/stats.mjs'").replaceAll("'./pages.mjs'", "'../../kit/pages.mjs'")
    .replaceAll('perf/out/' + dir + '/', 'perf/out/p9/' + dir + '/')
    .replaceAll('5221', '5251').replaceAll('5222', '5252')
  writeFileSync(script,source)
  await run(script, ['ab',out(dir), ...pages])
}
async function record(name, repeat = false) {
  const sides = repeat ? ['a2','b2'] : ['a','b']
  const paths = sides.map(s=>join(tmp,'vis',name,s))
  const dir = out('visual/' + name)
  mkdirSync(dir,{recursive:true})
  if (repeat && !JSON.parse(readFileSync(join(dir,'normalized.json'))).different) return
  for (const [i,s] of sides.entries()) {
    const port = 5261+i
    await serve(join(tmp,name,s[0]), port, false)
    await run(kit('frames'), ['--url','http://127.0.0.1:'+port,'--dir',paths[i],'--'+name,'--dpr','2','--wait-shaders'])
    for(const page of readdirSync(paths[i])) cpSync(join(paths[i],page,'frames.json'),join(dir,s+'-'+page+'.json'))
  }
  if (repeat) {
    const [a,b] = ['a','b'].map(s=>join(tmp,'vis',name,s))
    for(const [label,args] of [['aa',[a,paths[0]]],['bb',[b,paths[1]]],['dual',[a,b,'--also',paths[0]]],['repeat',[a,paths[1],'--also',paths[0]]]]) {
      await run(kit('pixels'),[...args,'--empty-placeholders','--json',join(dir,label+'.json')],process.cwd(),true)
    }
    return
  }
  await run(kit('pixels'),[...paths,'--json',join(dir,'strict.json')],process.cwd(),true)
  await run(kit('pixels'),[...paths,'--empty-placeholders','--json',join(dir,'normalized.json')],process.cwd(),true)
}
for(const job of process.argv.slice(2)) {
  console.log('BEGIN',job,new Date().toISOString())
  try {
    if (['site','standard','drag','offscreen','visual','routes','checks','repeat','repeat-routes','recheck'].includes(job)) {
      for(const [i,s] of sides.entries()) await serve(join(tmp,s,'dist'),5221+i,true)
    }
    switch(job) {
      case 'fixtures': await fixtures(); break
      case 'site':
        for (const page of ['home','components','button','select','changelog']) {
          if (!existsSync(out('site/'+page+'.json'))) await run(kit('site-routes'),['--pages',page,'--rounds','4','--out',out('site')])
        }
        await run(out('site/summarize.mjs'))
        break
      case 'standard':
        await run(kit('ab'),['--a',urls[0],'--b',urls[1],'--pages','select,slider,radio','--rounds','4','--dpr','2','--out',out('standard')])
        break
      case 'drag': await run(kit('slider-latency'),[...urls,out('drag'),'4']); break
      case 'first': await isolated('first-glass',['button','select','select40','select80']); break
      case 'wave': await isolated('transitions',['wave','band']); break
      case 'offscreen':
        for(const [i,s] of ['a','b'].entries()) await run(kit('offscreen'),[urls[i],out('offscreen-'+s+'.json'),...(i?['--expect-release']:[])])
        break
      case 'visual':
        for (const mode of ['main','return','routes','checks']) await run(out('visual/run.mjs'),[mode])
        break
      case 'routes': case 'checks': await run(out('visual/run.mjs'),[job]); break
      case 'recheck': await run(out('visual/run.mjs'),['checks','visibility-a,reentry','-retry']); break
      case 'repeat': await run(out('visual/run.mjs'),['repeat','tabs','main']); break
      case 'repeat-routes': {
        const { pages } = JSON.parse(readFileSync(out('visual/routes-content.json')))
        const list = pages.filter(p=>p.rest.bad+p.motion.bad>0).map(p=>p.name.split('@')[0])
        if (list.length) await run(out('visual/run.mjs'),['repeat',list.join(','),'routes'])
        break
      }
      case 'tabs': case 'transitions': await record(job); break
      case 'repeat-tabs': case 'repeat-transitions': await record(job.slice(7),true); break
      default: throw Error(job)
    }
    console.log('END',job,new Date().toISOString())
  } catch(e) {
    console.error('FAILED',job,e)
    process.exitCode = 1
    if (job==='fixtures') break
  } finally {
    for(const child of children.splice(0)) child.kill()
    await sleep(500)
  }
}
