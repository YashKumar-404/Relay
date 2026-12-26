import { useEffect, useState } from 'react'
import * as Y from 'yjs'
import { info, newId, seed, type Peer, type Point } from './model'

// This transport never contacts a server. Presence is ephemeral, snapshots are per origin.
class TabChannel {
  id = newId()
  connected = true
  volatile = this
  channel: BroadcastChannel
  self: Peer
  private listeners = new Set<(id: string, p: Point | null) => void>()
  constructor(key: string, name: string) {
    this.channel = new BroadcastChannel(key)
    this.self = { id: this.id, name, color: '#6553ce' }
  }
  emit(event: string, value: unknown) {
    if (event === 'edit') this.self.task = String(value || '')
    this.channel.postMessage({ event, peer: this.self, value })
  }
  on(event: string, fn: (id: string, p: Point | null) => void) {
    if (event === 'point') this.listeners.add(fn)
  }
  off(event: string, fn: (id: string, p: Point | null) => void) {
    if (event === 'point') this.listeners.delete(fn)
  }
  point(id: string, p: Point | null) {
    this.listeners.forEach((fn) => fn(id, p))
  }
}
function encode(doc: Y.Doc) {
  return btoa(Array.from(Y.encodeStateAsUpdate(doc), (n) => String.fromCharCode(n)).join(''))
}
function decode(data: string) {
  return Uint8Array.from(atob(data), (s) => s.charCodeAt(0))
}
export function useDemo(room: string, name: string, initial: string) {
  const key = 'relay.demo.' + room
  const [doc] = useState(() => new Y.Doc())
  const [socket] = useState(() => new TabChannel(key, name))
  const [peers, setPeers] = useState<Peer[]>([socket.self])
  const [ready, setReady] = useState(false)
  const [status, setStatus] = useState('Browser demo')
  const [, draw] = useState(0)
  useEffect(() => {
    let closed = false
    const members = new Map<string, { peer: Peer; time: number }>()
    const renderPeers = () => setPeers([socket.self, ...[...members.values()].map((m) => m.peer)])
    const load = () => {
      const data = localStorage.getItem(key)
      if (data) Y.applyUpdate(doc, decode(data), socket)
      else {
        const source = seed(room)
        if (!info(source).has('title') && initial) info(source).set('title', initial)
        Y.applyUpdate(doc, Y.encodeStateAsUpdate(source), socket)
        localStorage.setItem(key, encode(doc))
        source.destroy()
      }
    }
    function save() {
      return navigator.locks
        .request(key, () => {
          load()
          localStorage.setItem(key, encode(doc))
        })
        .catch(() => setStatus('Unsaved'))
    }
    const changed = (bytes: Uint8Array, origin: unknown) => {
      draw((n) => n + 1)
      if (origin !== socket) {
        socket.emit('delta', bytes)
        void save()
      }
    }
    const leave = () => socket.emit('leave', null)
    const refresh = (event: StorageEvent) => {
      if (event.key === key && event.newValue) Y.applyUpdate(doc, decode(event.newValue), socket)
    }
    const timer = setInterval(() => {
      socket.emit('heartbeat', null)
      for (const [id, m] of members) if (Date.now() - m.time > 16000) members.delete(id)
      renderPeers()
    }, 5000)
    navigator.locks
      .request(key, () => {
        if (closed) return
        load()
        doc.on('update', changed)
        socket.channel.onmessage = ({ data: { event, peer, value } }) => {
          if (event === 'leave') members.delete(peer.id)
          else members.set(peer.id, { peer, time: Date.now() })
          if (event === 'point') return socket.point(peer.id, value)
          if (event === 'delta') Y.applyUpdate(doc, value, socket)
          if (event === 'join') socket.emit('heartbeat', null)
          renderPeers()
        }
        socket.emit('join', null)
        window.addEventListener('pagehide', leave)
        window.addEventListener('storage', refresh)
        setReady(true)
      })
      .catch(() => setStatus('Storage unavailable'))
    return () => {
      closed = true
      clearInterval(timer)
      window.removeEventListener('pagehide', leave)
      window.removeEventListener('storage', refresh)
      doc.off('update', changed)
      leave()
      socket.channel.close()
    }
  }, [doc, socket])
  return { doc, socket, peers, status, ready }
}
