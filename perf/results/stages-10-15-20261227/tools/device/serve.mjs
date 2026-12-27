// Read-only local server for already-built, root-relative website assets.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createReadStream, readFileSync, realpathSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { isIPv4 } from 'node:net'
import { extname, join, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const privateIP = host => isIPv4(host) && /^(?:127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(host)
const types = {
  '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.json': 'application/json', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm',
}
export async function serve({ dist = 'dist', host = '127.0.0.1', port = 5248 } = {}) {
  assert.ok(privateIP(host), 'Bind to a specific loopback or private IPv4 address')
  assert.ok(Number.isInteger(port) && port >= 0 && port <= 65535)
  const root = realpathSync(resolve(dist))
  const original = readFileSync(join(root, 'index.html'), 'utf8')
  const productionEntry = original.match(/<script\b[^>]*src="(\.?\/assets\/[^"]+\.js)"/i)?.[1]
  assert.ok(/<head\b/i.test(original) && productionEntry &&
    (productionEntry.startsWith('/') || /<base\b[^>]*href="\/"/i.test(original)),
    'Expected a local build with a root-relative script or a root base element')
  const hash = createHash('sha256').update(original).digest('hex')
  const home = readFileSync(new URL('./start.html', import.meta.url))
  const probe = readFileSync(new URL('./probe.js', import.meta.url))
  const html = original.replace(/<script\b[^>]*\bsrc=["'](?:https?:)?\/\/[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<head\b[^>]*>/i, head => head + '<script data-site="' + hash + '" src="/__device/probe.js"></script>')
  let authority
  const server = createServer((request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    response.setHeader('Content-Security-Policy', [
      "default-src 'self' data: blob:", "connect-src 'self'", "script-src 'self' 'unsafe-inline' blob:",
      "style-src 'self' 'unsafe-inline'", "form-action 'none'", "base-uri 'self'", "frame-ancestors 'none'", "object-src 'none'",
    ].join('; '))
    response.setHeader('X-Content-Type-Options', 'nosniff')
    response.setHeader('Referrer-Policy', 'no-referrer')
    response.setHeader('X-DNS-Prefetch-Control', 'off')
    const stop = (status = 404) => { response.writeHead(status); response.end() }
    const send = (type, data) => {
      response.writeHead(200, { 'Content-Type': type + '; charset=utf-8' })
      response.end(data)
    }
    if (!privateIP(request.socket.remoteAddress) || request.headers.host !== authority) return stop(403)
    if (!['GET', 'HEAD'].includes(request.method)) return stop(405)
    try {
      const url = new URL(request.url, 'http://' + authority)
      if (url.host !== authority) return stop(403)
      const path = decodeURIComponent(url.pathname)
      if (path === '/') return send('text/html', home)
      if (path === '/__device/probe.js') return send('text/javascript', probe)
      if (path === '/components/button' && /^(android|safari|cdp-touch|cdp-mouse)$/.test(url.searchParams.get('probe'))) {
        return send('text/html', html)
      }
      if (!path.startsWith('/') || /[\\:\0]/.test(path) || path.split('/').some(s => s.startsWith('.'))) return stop()
      const type = types[extname(path).toLowerCase()]
      if (!type) return stop()
      const filename = realpathSync(join(root, path.slice(1)))
      if (!filename.startsWith(root + sep)) return stop(403)
      const stat = statSync(filename)
      if (!stat.isFile()) return stop()
      response.writeHead(200, { 'Content-Type': type, 'Content-Length': stat.size })
      if (request.method === 'HEAD') return response.end()
      createReadStream(filename).on('error', () => response.destroy()).pipe(response)
    } catch { stop() }
  })
  await new Promise((accept, reject) => {
    server.once('error', reject)
    server.listen(port, host, accept)
  })
  authority = host + ':' + server.address().port
  const base = 'http://' + authority
  return { base, hash, close: () => new Promise(resolve => { server.close(resolve); server.closeIdleConnections() }) }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const { values } = parseArgs({ options: { dist: { type: 'string' }, host: { type: 'string' }, port: { type: 'string' } } })
  const server = await serve({ ...values, port: Number(values.port || 5248) })
  console.log('Device check', server.base + '/', 'index SHA-256', server.hash)
  process.once('SIGINT', () => void server.close())
}
