import { createServer } from 'node:http'
import { attach } from '../server/realtime.js'
import { storage } from '../server/store.js'

// The server is exported for Fluid compute. Local development listens in server/index.ts.
const { RELAY_PASSWORD } = process.env
const DATABASE_URL = process.env.DATABASE_URL || process.env.NEON_DB_DATABASE_URL
const REDIS_URL = process.env.REDIS_URL || process.env.REDIS_DB_REDIS_URL
const configured = Boolean(
  DATABASE_URL && REDIS_URL && RELAY_PASSWORD && RELAY_PASSWORD.length >= 16,
)
const server = createServer((_, res) => {
  res.writeHead(configured ? 200 : 503, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  })
  res.end(JSON.stringify({ configured }))
})
if (configured) {
  attach(server, { db: storage('', DATABASE_URL), redis: REDIS_URL, password: RELAY_PASSWORD })
  // Normalize either the full function URL or the already-stripped upgrade path.
  server.prependListener('upgrade', (req) => {
    const url = new URL(req.url || '/', 'http://localhost')
    if (/^\/(api\/relay\/?)?(socket\.io\/?)?$/.test(url.pathname))
      req.url = '/socket.io/' + url.search
  })
} else {
  server.on('upgrade', (_, s) =>
    s.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n'),
  )
}
export default server
