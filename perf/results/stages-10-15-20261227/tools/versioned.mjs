// Exercise the built website with versioned assets served by a second loopback origin.
// node .../tools/versioned.mjs dist report.json
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {createHash} from 'node:crypto'
import {spawn} from 'node:child_process'
import {readFileSync,writeFileSync,readdirSync,existsSync,mkdirSync} from 'node:fs'
import {dirname,resolve,extname} from 'node:path'
import {once} from 'node:events'

const [folder,output] = process.argv.slice(2)
assert.ok(folder && output && !existsSync(output))
const html=readFileSync(resolve(folder,'index.html'),'utf8')
const prefix='/liquidglass-vue/'+createHash('sha256').update(html).digest('hex').slice(0,12)+'/assets/'
const rows = new Map()
for(const entry of readdirSync(folder,{recursive:true,withFileTypes:true})){
  if(!entry.isFile())continue
  const file=resolve(entry.parentPath,entry.name)
  const name=file.slice(resolve(folder).length).replaceAll('\\','/')
  rows.set(name,file)
}
const types={'.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.json':'application/json','.woff2':'font/woff2','.txt':'text/plain','.html':'text/html'}
const report={prefix,script:'check-site-routes',documents:[],assets:{},missing:[],version:'index.html content hash, local rehearsal only'}
const services=[]
async function start(handler){
  const server=createServer((req,res)=>{
    const path=decodeURIComponent(new URL(req.url,'http://local').pathname)
    handler(path,res)
  })
  services.push(server)
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  return 'http://127.0.0.1:'+server.address().port
}
function respond(path,res,file){
  if(!file) {
    report.missing.push(path)
    res.writeHead(404).end()
    return
  }
  res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-cache'})
  res.end(readFileSync(file))
}
try {
  const cdn=await start((path,res)=>{
    res.setHeader('Access-Control-Allow-Origin',site)
    const name=path.startsWith(prefix)?path.slice(prefix.length):''
    if(name)report.assets[name]=(report.assets[name]||0)+1
    respond(path,res,name && rows.get('/assets/'+name))
  })
  const page=html.replaceAll('="./assets/','="'+cdn+prefix)
  assert.ok(page.includes('src="'+cdn+prefix))
  const site=await start((path,res)=>{
    if(/^\/(?:en\/)?(?:(?:components|guide)(?:\/[^./]+)?|perf|playground)?\/?$/.test(path)){
      report.documents.push(path)
      return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}).end(page)
    }
    respond(path,res,!path.startsWith('/assets/') && rows.get(path))
  })
  const child=spawn(process.execPath,['perf/kit/check-site-routes.mjs','--url',site],{windowsHide:true})
  let log=''
  for(const stream of [child.stdout,child.stderr]){
    stream.setEncoding('utf8')
    stream.on('data',part=>log+=part)
  }
  const [code]=await once(child,'exit')
  report.exit=code
  report.log=log.replaceAll(resolve('.')+'\\','').replaceAll(site,'<site>').replaceAll(cdn,'<cdn>').trimEnd().split(/\r?\n/)
  const requested=Object.keys(report.assets)
  report.raw=requested.filter(name=>name.includes('-source-'))
  report.outcome=code===0 && !report.missing.length && report.raw.length>0 && requested.some(name=>name.endsWith('.css'))
  mkdirSync(dirname(output),{recursive:true})
  writeFileSync(output,JSON.stringify(report,null,2)+'\n')
  console.log(report.documents.length,'documents;',requested.length,'versioned assets;',report.raw.length,'source chunks')
  if(!report.outcome)console.log(log.slice(-700),report.missing)
  assert.ok(report.outcome)
} finally {
  for (const service of services) { service.close(); service.closeAllConnections() }
}
