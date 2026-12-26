// Optional smoke test against one running server or two connected to the same DB and Redis.
import * as Y from 'yjs'
import { io, Socket } from 'socket.io-client'
import assert from 'node:assert/strict'
import { add, newId, tasks } from '../src/model.ts'

const first = process.env.RELAY_A || 'http://127.0.0.1:4200'
const second = process.env.RELAY_B || first
const key = newId()
const sockets: Socket[] = []
function once(socket: Socket, event: string): Promise<any[]> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Timed out waiting for ' + event)), 10000)
    socket.once(event, (...args) => {
      clearTimeout(timer)
      resolve(args)
    })
  })
}
async function join(url: string, name: string) {
  const socket = io(url, {
    auth: { room: key, name, passphrase: process.env.RELAY_PASSWORD },
    path: process.env.RELAY_PASSWORD ? '/api/relay/socket.io' : '/socket.io',
    addTrailingSlash: !process.env.RELAY_PASSWORD,
    transports: ['websocket'],
    reconnection: false,
  })
  sockets.push(socket)
  const [data] = await once(socket, 'snapshot')
  const doc = new Y.Doc()
  Y.applyUpdate(doc, data)
  return { socket, doc }
}
try {
  const a = await join(first, 'Alex')
  const b = await join(second, 'Sam')
  const point = { anchor: 'workspace', x: 0.25, y: 0.5 }
  const cursor = once(b.socket, 'point')
  a.socket.emit('point', point)
  assert.deepEqual(await cursor, [a.socket.id, point])
  const delta = once(b.socket, 'delta')
  add(a.doc, 1, 'Live test')
  const ack = await a.socket.timeout(8000).emitWithAck('change', Y.encodeStateAsUpdate(a.doc))
  assert.equal(ack, true)
  Y.applyUpdate(b.doc, (await delta)[0])
  assert.equal(tasks(b.doc)[0].get('title').toString(), 'Live test')
  a.socket.disconnect()
  const c = await join(first, 'Returning')
  assert.deepEqual(tasks(c.doc)[0].toJSON(), tasks(b.doc)[0].toJSON())
  console.log('Cursor, live update and durable reconnect passed.')
} finally {
  sockets.forEach((s) => s.disconnect())
}
