import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import * as Y from 'yjs'
import { info, Peer, Point } from './model'

import { useDemo } from './demo'
export const demo = import.meta.env.VITE_RELAY_MODE === 'demo'
export const cloud = import.meta.env.VITE_RELAY_MODE === 'cloud'
export const useBoard = demo ? useDemo : useServer
function useServer(room: string, name: string, initial: string) {
  const [doc] = useState(() => new Y.Doc())
  const [socket] = useState(() =>
    io({
      autoConnect: false,
      transports: ['websocket'],
      path: cloud ? '/api/relay/socket.io' : '/socket.io',
      addTrailingSlash: !cloud,
      auth: {
        room,
        name,
        ...(cloud ? { passphrase: sessionStorage.getItem('relay.access') } : {}),
      },
    }),
  )
  const [peers, setPeers] = useState<Peer[]>([])
  const [ready, setReady] = useState(false)
  const [status, setStatus] = useState('Connecting')
  const [, render] = useState(0)
  useEffect(() => {
    let pending: Uint8Array[] = []
    let sending = false,
      synced = false,
      closed = false
    let timer: ReturnType<typeof setTimeout>
    const retry = () => {
      clearTimeout(timer)
      timer = setTimeout(flush, 2500)
    }
    function flush() {
      if (closed || sending || !synced || !socket.connected) return
      if (!pending.length) {
        setStatus('Live')
        return
      }
      sending = true
      setStatus('Saving')
      const batch = pending
      pending = []
      socket
        .timeout(7000)
        .emit('change', Y.mergeUpdates(batch), (err: Error | null, ok: boolean) => {
          sending = false
          if (err || !ok) {
            pending = batch.concat(pending)
            setStatus('Unsaved')
            retry()
          } else flush()
        })
    }
    function update(bytes: Uint8Array, origin: unknown) {
      render((i) => i + 1)
      if (origin !== socket) {
        pending.push(bytes)
        flush()
      }
    }
    function warn(e: BeforeUnloadEvent) {
      if (pending.length || sending) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    const offline = () => {
      synced = false
      setPeers([])
      setStatus('Offline')
    }
    doc.on('update', update)
    socket.on('snapshot', (bytes: ArrayBuffer) => {
      Y.applyUpdate(doc, new Uint8Array(bytes), socket)
      synced = true
      if (initial && !info(doc).has('title')) info(doc).set('title', initial)
      setReady(true)
      flush()
    })
    socket.on('roster', setPeers)
    socket.on('delta', (bytes: ArrayBuffer) => Y.applyUpdate(doc, new Uint8Array(bytes), socket))
    socket.on('disconnect', offline).on('connect_error', (error) => {
      offline()
      if (error.message === 'Access denied') {
        sessionStorage.removeItem('relay.access')
        setStatus('Access denied')
      } else if (!socket.active) {
        setStatus('Shared storage unavailable')
      }
    })
    socket.on('read-error', () => setStatus('Retrying'))
    const resync = setInterval(() => {
      if (socket.connected) socket.emit('resync')
    }, 30000)
    window.addEventListener('beforeunload', warn)
    socket.connect()
    return () => {
      closed = true
      clearInterval(resync)
      clearTimeout(timer)
      window.removeEventListener('beforeunload', warn)
      doc.off('update', update)
      socket.removeAllListeners()
      socket.disconnect()
    }
  }, [socket, doc])
  return { doc, socket, peers, ready, status }
}

// Relative positions keep the caret attached to the same characters during remote edits.
export function SharedText({
  text,
  label,
  multi = false,
}: {
  text: Y.Text
  label: string
  multi?: boolean
}) {
  const input = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null)
  useLayoutEffect(() => {
    const el = input.current!
    el.value = text.toString()
    let range: Y.RelativePosition[] = []
    const remember = () => {
      if (document.activeElement !== el) return
      range = [el.selectionStart, el.selectionEnd].map((i) =>
        Y.createRelativePositionFromTypeIndex(text, i ?? 0),
      )
    }
    const refresh = () => {
      if (el.value === text.toString()) return
      el.value = text.toString()
      if (document.activeElement === el && range.length) {
        const [a, b] = range.map(
          (pos) => Y.createAbsolutePositionFromRelativePosition(pos, text.doc!)?.index ?? 0,
        )
        el.setSelectionRange(a, b)
      }
    }
    const change = () => {
      const old = text.toString(),
        next = el.value
      let a = 0,
        b = 0
      while (a < old.length && old[a] === next[a]) a++
      while (
        b < Math.min(old.length, next.length) - a &&
        old[old.length - 1 - b] === next[next.length - 1 - b]
      )
        b++
      text.doc!.transact(() => {
        if (old.length > a + b) text.delete(a, old.length - a - b)
        if (next.length > a + b) text.insert(a, next.slice(a, next.length - b))
      })
      remember()
    }
    el.addEventListener('input', change)
    text.observe(refresh)
    document.addEventListener('selectionchange', remember)
    return () => {
      text.unobserve(refresh)
      el.removeEventListener('input', change)
      document.removeEventListener('selectionchange', remember)
    }
  }, [text])
  const props = {
    ref: (element: HTMLInputElement | HTMLTextAreaElement | null) => {
      input.current = element
    },
    'aria-label': label,
    placeholder: label,
  }
  return multi ? (
    <textarea {...props} maxLength={16000} rows={4} />
  ) : (
    <input {...props} maxLength={140} className="editTitle" />
  )
}

export function Cursors({
  peers,
  socket,
}: {
  peers: Peer[]
  socket: ReturnType<typeof useBoard>['socket']
}) {
  const [positions, set] = useState<Record<string, Point & { time: number }>>({})
  const [, draw] = useState(0)
  useEffect(() => {
    let last = 0
    function send(e: PointerEvent) {
      if (!socket.connected || performance.now() - last < 33) return
      last = performance.now()
      const anchor = (e.target as Element)?.closest<HTMLElement>('[data-anchor]')
      if (!anchor) {
        socket.volatile.emit('point', null)
        return
      }
      const r = anchor.getBoundingClientRect()
      socket.volatile.emit('point', {
        anchor: anchor.dataset.anchor,
        x: (e.clientX - r.left) / r.width,
        y: (e.clientY - r.top) / r.height,
      })
    }
    const hide = () => {
      if (socket.connected) socket.volatile.emit('point', null)
    }
    const receive = (id: string, p: Point | null) =>
      set((old) => {
        const next = { ...old }
        if (p) next[id] = { ...p, time: Date.now() }
        else delete next[id]
        return next
      })
    const reposition = () => draw((i) => i + 1)
    const expiry = setInterval(
      () =>
        set((old) => {
          const entries = Object.entries(old).filter(([, p]) => Date.now() - p.time < 8000)
          return entries.length === Object.keys(old).length ? old : Object.fromEntries(entries)
        }),
      1000,
    )
    socket.on('point', receive)
    document.addEventListener('pointermove', send)
    document.documentElement.addEventListener('pointerleave', hide)
    window.addEventListener('scroll', reposition, true)
    window.addEventListener('resize', reposition)
    return () => {
      clearInterval(expiry)
      socket.off('point', receive)
      document.removeEventListener('pointermove', send)
      document.documentElement.removeEventListener('pointerleave', hide)
      window.removeEventListener('scroll', reposition, true)
      window.removeEventListener('resize', reposition)
    }
  }, [socket])
  return (
    <>
      {peers.map((peer) => {
        const p = positions[peer.id]
        if (!p || peer.id === socket.id) return null
        const el = document.querySelector('[data-anchor="' + CSS.escape(p.anchor) + '"]')
        if (!el) return null
        const r = el.getBoundingClientRect()
        const x = r.left + p.x * r.width,
          y = r.top + p.y * r.height
        if (
          !document.elementFromPoint(x, y)?.closest('[data-anchor="' + CSS.escape(p.anchor) + '"]')
        )
          return null
        return (
          <div className="cursor" key={peer.id} style={{ left: x, top: y, color: peer.color }}>
            <svg viewBox="0 0 22 24" width="22">
              <path d="M2 2 20 14l-9 1-4 7Z" stroke="white" strokeWidth="1.6" fill="currentColor" />
            </svg>
            <span style={{ background: peer.color }}>{peer.name}</span>
          </div>
        )
      })}
    </>
  )
}
