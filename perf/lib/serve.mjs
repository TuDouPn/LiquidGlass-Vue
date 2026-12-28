// Serve the built site and let Vue Router handle direct requests to site routes.
//
//   node perf/lib/serve.mjs <folder> <port>
import { createReadStream, readFileSync, readdirSync, statSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { createServer } from 'node:http'
import path from 'node:path'

const [root = '.output/public', port = '5195'] = process.argv.slice(2)
// Optional precompression for transfer benchmarks. Keep zlib off the request path.
const compressed = new Map()
if (process.argv.includes('--gzip')) {
  for (const name of readdirSync(root, { recursive: true })) {
    if (!/\.(css|js|html)$/.test(name)) continue
    const asset = path.join(root, name)
    compressed.set(asset, gzipSync(readFileSync(asset)))
  }
}
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8', '.xml': 'application/xml' }
const siteRoute = /^\/(?:en\/)?(?:(?:guide|components)(?:\/[^/.]+)?|perf|playground)\/?$/
const file = (p) => {
  try {
    return statSync(p).isFile() ? p : null
  } catch {
    return null
  }
}
createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  const base = path.join(root, path.normalize(url).replace(/^(\.\.[/\\])+/, '').replace(/(.)\/$/, '$1'))
  const found = file(base) ?? file(`${base}.html`) ?? file(path.join(base, 'index.html'))
    ?? (siteRoute.test(url) ? file(path.join(root, 'index.html')) : null)
  const responseFile = found ?? file(path.join(root, '404.html'))
  if (compressed.has(responseFile) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) {
    res.setHeader('content-encoding', 'gzip')
    res.setHeader('vary', 'Accept-Encoding')
    res.setHeader('content-type', TYPES[path.extname(responseFile)])
    res.setHeader('cache-control', 'no-cache')
    return res.end(compressed.get(responseFile))
  }
  res.writeHead(found ? 200 : 404, { 'content-type': TYPES[path.extname(responseFile ?? '')] ?? 'text/plain; charset=utf-8', 'cache-control': 'no-cache' })
  if (responseFile) createReadStream(responseFile).pipe(res)
  else res.end('Not found')
}).listen(Number(port), '127.0.0.1', () => console.log(`serving ${root} on http://127.0.0.1:${port}`))
