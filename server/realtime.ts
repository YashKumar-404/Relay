import { Server } from 'socket.io'
import { createAdapter } from '@socket.io/redis-adapter'
import { createClient } from 'redis'
import { storage } from './store.js'
import type { Peer, Point } from '../src/model.js'

import type { Server as HttpServer } from 'node:http'
import { timingSafeEqual } from 'node:crypto'

export function attach(
  http: HttpServer,
  options: { db: ReturnType<typeof storage>; redis?: string; password?: string },
) {
  const { db, redis: REDIS_URL, password } = options
  const io = new Server(http, {
    transports: ['websocket'],
    maxHttpBufferSize: 2_000_000,
    allowRequest(req, cb) {
      const origin = req.headers.origin
      if (
        origin &&
        origin !== 'http://' + req.headers.host &&
        origin !== 'https://' + req.headers.host
      ) {
        return cb('Origin rejected', false)
      }
      // Each Socket retains the adapter active at construction, including on cold starts.
      start().then(
        () => cb(null, true),
        () => cb('Shared storage unavailable', false),
      )
    },
  })
  let init: Promise<void> | undefined
  async function initialize() {
    await db.init()
    if (!REDIS_URL) return
    const pub = createClient({
      url: REDIS_URL,
      socket: { connectTimeout: 6000, reconnectStrategy: (retries) => (retries < 3 ? 500 : false) },
    })
    const sub = pub.duplicate()
    for (const c of [pub, sub]) c.on('error', () => console.error('Redis connection error'))
    try {
      await Promise.all([pub.connect(), sub.connect()])
      io.adapter(createAdapter(pub, sub, { key: 'relay' }))
    } catch (err) {
      for (const c of [pub, sub]) if (c.isOpen) c.destroy()
      throw err
    }
  }
  function start() {
    return (init ??= initialize().catch((err) => {
      init = undefined
      throw err
    }))
  }
  const colors = ['#5060dd', '#cf5481', '#128774', '#b055c4', '#d76421', '#178acf']
  io.use((s, next) => {
    const { room, name, passphrase } = s.handshake.auth
    if (password) {
      const supplied = Buffer.from(typeof passphrase === 'string' ? passphrase : '')
      const expected = Buffer.from(password)
      if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected))
        return next(Error('Access denied'))
      delete s.handshake.auth.passphrase
    }
    if (
      typeof room !== 'string' ||
      !/^[A-Za-z0-9_-]{1,64}$/.test(room) ||
      typeof name !== 'string' ||
      !name.trim()
    )
      return next(Error('Invalid board or name'))
    s.data.room = room
    s.data.peer = {
      id: s.id,
      name: name.trim().slice(0, 32),
      color: colors[s.id.charCodeAt(0) % colors.length],
    }
    next()
  })
  io.on('connection', async (s) => {
    const key = s.data.room,
      room = 'board:' + key
    const peer: Peer = s.data.peer
    const roster = async () => {
      try {
        const sockets = await io.in(room).fetchSockets()
        io.to(room).emit(
          'roster',
          sockets.map((member) => member.data.peer),
        )
      } catch (e) {
        console.error('Presence sync failed', e)
      }
    }
    let lastPoint = 0
    s.on('point', (p: Point | null) => {
      if (p !== null) {
        if (
          !p ||
          typeof p.anchor !== 'string' ||
          p.anchor.length > 80 ||
          ![p.x, p.y].every((n) => Number.isFinite(n) && n >= 0 && n <= 1)
        )
          return
        if (Date.now() - lastPoint < 20) return
        lastPoint = Date.now()
      }
      s.to(room).volatile.emit('point', peer.id, p && { x: p.x, y: p.y, anchor: p.anchor })
    })
    s.on('edit', (task: string) => {
      peer.task = typeof task === 'string' ? task.slice(0, 64) : ''
      void roster()
    })
    s.on('disconnect', () => {
      void roster()
    })
    s.on('change', async (bytes: unknown, ack: unknown) => {
      if (typeof ack !== 'function') return
      if (!Buffer.isBuffer(bytes) || !bytes.length) {
        ack(false)
        return
      }
      try {
        await db.state(key, bytes)
        s.to(room).emit('delta', bytes)
        ack(true)
      } catch (e) {
        console.error('Write failed', e)
        ack(false)
      }
    })
    const sync = async () => {
      try {
        s.emit('snapshot', await db.state(key))
      } catch (e) {
        console.error('Read failed', e)
        s.emit('read-error')
      }
    }
    s.on('resync', () => {
      void sync()
      void roster()
    })
    await s.join(room)
    await sync()
    await roster()
  })
  return { io, start }
}
