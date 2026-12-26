import { Pool } from 'pg'
import * as fs from 'node:fs'
import { join } from 'node:path'
import * as Y from 'yjs'
import { seed } from '../src/model.js'

export function combine(old: Uint8Array, delta: Uint8Array) {
  const doc = new Y.Doc()
  Y.applyUpdate(doc, old)
  Y.applyUpdate(doc, delta)
  // Encoding includes pending structs and delete sets, even when packets arrive out of order.
  const bytes = Buffer.from(Y.encodeStateAsUpdate(doc))
  doc.destroy()
  return bytes
}
function initial(room: string) {
  const doc = seed(room)
  const snapshot = Buffer.from(Y.encodeStateAsUpdate(doc))
  doc.destroy()
  return snapshot
}
export function storage(dir: string, url?: string) {
  const pool = url ? new Pool({ connectionString: url }) : null
  return {
    async init() {
      if (pool)
        await pool.query(
          'CREATE TABLE IF NOT EXISTS relay_boards (room text PRIMARY KEY, snapshot bytea NOT NULL)',
        )
      else fs.mkdirSync(dir, { recursive: true })
    },
    async state(room: string, delta?: Uint8Array): Promise<Buffer> {
      if (!/^[A-Za-z0-9_-]{1,64}$/.test(room)) throw Error('Invalid board key')
      if (!pool) {
        // One local process. No await between read and rename.
        const dest = join(dir, room + '.yjs')
        const exists = fs.existsSync(dest)
        const old = exists ? fs.readFileSync(dest) : initial(room)
        const snapshot = delta ? combine(old, delta) : old
        if (!exists || delta) {
          fs.writeFileSync(dest + '.tmp', snapshot, { flush: true })
          fs.renameSync(dest + '.tmp', dest)
        }
        return snapshot
      }
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        const read =
          'SELECT snapshot FROM relay_boards WHERE room=$1' + (delta ? ' FOR UPDATE' : '')
        let result = await client.query(read, [room])
        if (!result.rowCount) {
          await client.query(
            'INSERT INTO relay_boards(room,snapshot) VALUES ($1,$2) ON CONFLICT DO NOTHING',
            [room, initial(room)],
          )
          result = await client.query(read, [room])
        }
        let bytes = result.rows[0].snapshot
        if (delta) {
          bytes = combine(bytes, delta)
          await client.query('UPDATE relay_boards SET snapshot=$2 WHERE room=$1', [room, bytes])
        }
        await client.query('COMMIT')
        return bytes
      } catch (e) {
        await client.query('ROLLBACK')
        throw e
      } finally {
        client.release()
      }
    },
    close: async () => {
      await pool?.end()
    },
  }
}
