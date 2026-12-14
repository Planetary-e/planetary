import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { randomBytes, randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { notebook } from '../src/memory.ts'

const key = randomBytes(32)
const vault = { role: 'a', name: 'north', key: () => key } as const
const save = { action: 'remember', kind: 'need', text: 'SYNTHETIC_NOTE_MARKER', hours: 1, approved: true } as const
function sealed(db: DatabaseSync) {
  return Buffer.from(db.prepare('SELECT sealed FROM personal_vault').get()!.sealed as Uint8Array)
}

test('encrypted legacy migration is atomic, keeps owners’ decisions and reopens without plaintext', t => {
  const dir = mkdtempSync(join(tmpdir(), 'planetary-notes-'))
  const file = join(dir, 'test.sqlite')
  let db = new DatabaseSync(file)
  t.after(() => { db.close(); rmSync(dir, { recursive: true, force: true }) })
  const note = { id: randomUUID(), kind: save.kind, text: save.text, created: 1, updated: 2,
    expires: 5000, paused: true, source: 'corrected' }
  db.exec('CREATE TABLE personal_notes(singleton INTEGER PRIMARY KEY, revision INTEGER, notes TEXT)')
  db.prepare('INSERT INTO personal_notes VALUES (1, 5, ?)').run(JSON.stringify([note]))
  assert.throws(() => notebook(db, { ...vault, key: () => { throw Error('unavailable') } }), /migration/)
  assert.equal(db.prepare('SELECT revision FROM personal_notes').get()!.revision, 5)
  const book = notebook(db, vault)
  assert.deepEqual(book.current(100), { revision: 5, notes: [note] })
  assert.throws(() => db.prepare('SELECT * FROM personal_notes'))
  const before = sealed(db)
  book.change({ action: 'resume', id: note.id }, 5, 200)
  book.change({ action: 'pause', id: note.id }, 6, 200)
  assert.ok(!before.subarray(0, 12).equals(sealed(db).subarray(0, 12)))
  db.close()
  db = new DatabaseSync(file)
  assert.deepEqual(notebook(db, vault).current(300), { revision: 7, notes: [note] })
  for (const name of readdirSync(dir)) assert.ok(!readFileSync(join(dir, name)).includes(save.text))
})

test('notebook rejects swapped keys, scopes, tampering and missing keys without replacement', t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  notebook(db, vault).change(save, 0, 100)
  const bytes = sealed(db)
  for (const different of [{ role: 'b' as const }, { name: 'other' }, { key: () => randomBytes(32) }]) {
    assert.throws(() => notebook(db, { ...vault, ...different }).current(100), /verify/)
  }
  let existing = false
  assert.throws(() => notebook(db, { ...vault, key: required => {
    existing = required
    throw Error('missing')
  } }).change(save, 1, 101))
  assert.ok(existing)
  assert.ok(sealed(db).equals(bytes))
  db.exec('UPDATE personal_vault SET revision=2')
  assert.throws(() => notebook(db, vault).current(100), /verify/)
  db.exec('UPDATE personal_vault SET revision=1')
  for (const index of [0, 13, bytes.length - 1]) {
    const changed = Buffer.from(bytes)
    changed[index] ^= 1
    db.prepare('UPDATE personal_vault SET sealed=?').run(changed)
    assert.throws(() => notebook(db, vault).current(100), /verify/)
  }
})

test('a clock rollback suspends access without deleting recent notes or renewing expiry', t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const original = notebook(db, vault).change(save, 0, 100)
  assert.throws(() => notebook(db, vault).current(99), /clock/)
  assert.deepEqual(notebook(db, vault).current(101), original)
  assert.deepEqual(notebook(db, vault).current(original.notes[0].expires).notes, [])
  assert.deepEqual(notebook(db, vault).current(101).notes, [])
})
