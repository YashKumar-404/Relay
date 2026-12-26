import { createServer } from 'node:http'
import { attach } from '../server/realtime.js'
import { storage } from '../server/store.js'

// The server is exported for Fluid compute. Local development listens in server/index.ts.
const { DATABASE_URL, REDIS_URL, RELAY_PASSWORD } = process.env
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
    if (req.url?.startsWith('/api/relay/socket.io')) req.url = req.url.slice('/api/relay'.length)
  })
} else {
  server.on('upgrade', (_, s) =>
    s.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n'),
  )
}
export default server
