import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as Y from 'yjs'
import { storage, combine } from '../server/store.ts'
import { add, cards, move, seed, tasks, newId } from '../src/model.ts'

function restore(data: Uint8Array) {
  const doc = new Y.Doc()
  Y.applyUpdate(doc, data)
  return doc
}
test('independent replicas merge simultaneous typing, a move and a comment', () => {
  const a = seed('project')
  const card = add(a, 0, 'Beta')
  const b = restore(Y.encodeStateAsUpdate(a))
  const other = tasks(b)[0]
  card.get('title').insert(0, 'Start ')
  move(a, card, 3)
  other.get('title').insert(4, ' end')
  other.get('comments').push([{ name: 'Riya', at: Date.now(), message: 'Ready' }])
  const x = Y.encodeStateAsUpdate(a),
    y = Y.encodeStateAsUpdate(b)
  for (const bytes of [combine(x, y), combine(y, x)]) {
    const doc = restore(bytes)
    assert.equal(cards(doc).size, 1)
    const entry = tasks(doc)[0]
    assert.equal(entry.get('title').toString(), 'Start Beta end')
    assert.equal(entry.get('stage'), 3)
    assert.equal(entry.get('comments').length, 1)
  }
})
test('a delete wins over edits to a removed card', () => {
  const doc = seed('launch')
  const remote = restore(Y.encodeStateAsUpdate(doc))
  const id = tasks(doc)[0].get('id')
  cards(doc).delete(id)
  cards(remote).get(id)!.set('priority', 0)
  Y.applyUpdate(doc, Y.encodeStateAsUpdate(remote))
  assert.ok(!cards(doc).has(id))
})
test('ordering can insert before the first task and between tasks', () => {
  const doc = new Y.Doc()
  const first = add(doc, 1, 'one'),
    next = add(doc, 0, 'two')
  move(doc, next, 1, first.get('id'))
  const third = add(doc, 1, 'three')
  move(doc, third, 1, first.get('id'))
  assert.deepEqual(
    tasks(doc).map((t) => t.get('title').toString()),
    ['two', 'three', 'one'],
  )
})
test('out-of-order and duplicate edits are idempotent', () => {
  const doc = new Y.Doc()
  const log: Uint8Array[] = []
  doc.on('update', (bytes) => log.push(bytes))
  const card = add(doc, 0, 'Start')
  card.get('title').insert(5, ' here')
  let bytes = Y.encodeStateAsUpdate(new Y.Doc())
  for (const delta of [log[1], log[0], log[1]]) bytes = combine(bytes, delta)
  assert.equal(tasks(restore(bytes))[0].get('title').toString(), 'Start here')
})
for (const mode of ['local', 'postgres']) {
  test(
    mode + ' persists concurrent independent writes and isolates projects',
    { skip: mode === 'postgres' && !process.env.TEST_DATABASE_URL },
    async () => {
      const dir = mkdtempSync(join(tmpdir(), 'relay-'))
      const db = storage(dir, mode === 'postgres' ? process.env.TEST_DATABASE_URL : undefined)
      const key = newId()
      try {
        await db.init()
        const original = await db.state(key)
        await Promise.all(
          Array.from({ length: 8 }, async (_, i) => {
            const doc = restore(original)
            add(doc, 0, String(i))
            await db.state(key, Y.encodeStateAsUpdate(doc))
          }),
        )
        assert.equal(cards(restore(await db.state(key))).size, 8)
        assert.equal(cards(restore(await db.state(newId()))).size, 0)
        await assert.rejects(db.state('../invalid'))
        await assert.rejects(db.state(key, Buffer.from([255])))
        assert.equal(cards(restore(await db.state(key))).size, 8)
      } finally {
        await db.close()
        rmSync(dir, { recursive: true, force: true })
      }
    },
  )
}
