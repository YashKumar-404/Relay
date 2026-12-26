import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve } from 'node:path'
import { attach } from './realtime.js'
import { storage } from './store.js'
const {
  PORT = '4200',
  HOST = '127.0.0.1',
  DATABASE_URL,
  REDIS_URL,
  DATA_DIR = 'data',
} = process.env
if (REDIS_URL && !DATABASE_URL) throw Error('Redis fan-out requires shared PostgreSQL storage.')
const db = storage(DATA_DIR, DATABASE_URL)

const types: Record<string, string> = {
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.svg': 'image/svg+xml',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
}
const http = createServer(async (req, res) => {
  const path = (req.url ?? '/').split('?')[0]
  if (path === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ storage: DATABASE_URL ? 'postgres' : 'local', redis: !!REDIS_URL }))
    return
  }
  if (vite) {
    vite.middlewares(req, res)
    return
  }
  const file = path === '/' ? '/index.html' : path
  if (!/^\/[a-zA-Z0-9_./-]+$/.test(file) || file.includes('..') || !types[extname(file)]) {
    res.writeHead(404).end()
    return
  }
  try {
    const bytes = await readFile(resolve('dist', '.' + file))
    res.writeHead(200, {
      'Content-Type': types[extname(file)],
      'X-Content-Type-Options': 'nosniff',
    })
    res.end(bytes)
  } catch {
    res.writeHead(404).end()
  }
})
const vite = process.argv.includes('--dev')
  ? await (
      await import('vite')
    ).createServer({
      server: { middlewareMode: true, hmr: { server: http, path: '/hmr' } },
      appType: 'spa',
    })
  : null
await attach(http, { db, redis: REDIS_URL }).start()
http.listen(Number(PORT), HOST, () =>
  console.log(
    'Relay running at http://' +
      HOST +
      ':' +
      PORT +
      ' (' +
      (DATABASE_URL ? 'PostgreSQL' : 'local files') +
      (REDIS_URL ? ' + Redis' : '') +
      ')',
  ),
)
