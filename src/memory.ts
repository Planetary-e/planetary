import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { exact, identifier } from './connection.ts'
import { Blocked, hour, line, requireThat } from './policy.ts'
import { kinds, type Memory, type MemoryCommand, type Notebook } from './understanding.ts'

type Vault = { role: 'a' | 'b', name: string, key: (existing: boolean) => Buffer }

function validate(notes: Memory[], revision: number) {
  requireThat(Number.isSafeInteger(revision) && revision >= 0 && Array.isArray(notes) && notes.length <= 12)
  requireThat(new Set(notes.map(n => n.id)).size === notes.length)
  for (const note of notes) {
    exact(note, 'created,expires,id,kind,paused,source,text,updated')
    identifier(note.id)
    line(note.text, 240)
    requireThat(kinds.includes(note.kind) && typeof note.paused === 'boolean' &&
      ['corrected', 'confirmed'].includes(note.source) &&
      [note.created, note.updated, note.expires].every(Number.isSafeInteger) &&
      note.created <= note.updated && note.updated < note.expires)
  }
}

// A different key per workspace. Authenticate the clear revision as well as
// the workspace so ciphertext cannot be moved between owners or revisions.
export function notebook(db: DatabaseSync, vault: Vault) {
  let key: Buffer | undefined
  const aad = (revision: number) => Buffer.from(JSON.stringify(['planetary/personal-memory', 1,
    vault.role, vault.name, revision]))
  function seal(notes: Memory[], revision: number) {
    validate(notes, revision)
    const nonce = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', key ??= vault.key(false), nonce)
    cipher.setAAD(aad(revision))
    const clear = Buffer.from(JSON.stringify(notes))
    try {
      return Buffer.concat([nonce, cipher.update(clear), cipher.final(), cipher.getAuthTag()])
    } finally { clear.fill(0) }
  }
  function open(sealed: Uint8Array, revision: number): Memory[] {
    const bytes = Buffer.from(sealed)
    requireThat(bytes.length >= 30 && bytes.length <= 65536)
    const decipher = createDecipheriv('aes-256-gcm', key ??= vault.key(true), bytes.subarray(0, 12))
    decipher.setAAD(aad(revision))
    decipher.setAuthTag(bytes.subarray(-16))
    const clear = decipher.update(bytes.subarray(12, -16))
    try {
      decipher.final()
      const notes = JSON.parse(clear.toString())
      validate(notes, revision)
      return notes
    } finally { clear.fill(0) }
  }

  // Upgrade the original single row atomically. An encrypted table is never
  // parsed as legacy JSON, including after authentication or device failure.
  db.exec('PRAGMA secure_delete = ON; BEGIN IMMEDIATE')
  try {
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('personal_notes','personal_vault')").all()
    requireThat(tables.length <= 1)
    db.exec(`CREATE TABLE IF NOT EXISTS personal_vault (
      singleton INTEGER PRIMARY KEY CHECK(singleton=1), revision INTEGER NOT NULL, sealed BLOB NOT NULL
    ) STRICT`)
    if (tables[0]?.name === 'personal_notes') {
      const row = db.prepare('SELECT revision, notes FROM personal_notes WHERE singleton=1').get()!
      const revision = Number(row.revision)
      const notes = JSON.parse(String(row.notes))
      validate(notes, revision)
      requireThat(revision > 0 || !notes.length)
      if (revision || notes.length) db.prepare('INSERT INTO personal_vault VALUES (1, ?, ?)').run(revision, seal(notes, revision))
      db.exec('DROP TABLE personal_notes')
    }
    db.exec('COMMIT')
  } catch {
    db.exec('ROLLBACK')
    throw new Blocked('Notebook migration unavailable. Check your local key and previous database.')
  }
  const read = db.prepare('SELECT revision, sealed FROM personal_vault WHERE singleton=1')
  const write = db.prepare('UPDATE personal_vault SET revision=revision+1, sealed=? WHERE singleton=1 AND revision=?')
  const insert = db.prepare('INSERT OR IGNORE INTO personal_vault VALUES (1, 1, ?)')
  function persist(book: Notebook) {
    if (book.revision === 0) {
      // Serialize first key publication with other local writers and migration.
      db.exec('BEGIN IMMEDIATE')
      try {
        requireThat(!read.get())
        requireThat(insert.run(seal(book.notes, 1)).changes === 1)
        db.exec('COMMIT')
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    } else {
      requireThat(write.run(seal(book.notes, book.revision + 1), book.revision).changes === 1)
    }
    book.revision++
  }
  function current(now: number): Notebook {
    const row = read.get()
    if (!row) return { revision: 0, notes: [] }
    const revision = Number(row.revision)
    let all: Memory[]
    try { all = open(row.sealed as Uint8Array, revision) }
    catch { throw new Blocked('Cannot unlock or verify these notes. Check the original device and key.') }
    requireThat(all.every(n => n.updated <= now), 'Check your local clock before using these notes.')
    const notes = all.filter(n => now < n.expires)
    const book = { revision, notes }
    if (notes.length !== all.length) persist(book)
    return book
  }
  function change(command: MemoryCommand, revision: number | undefined, now: number) {
    const book = current(now)
    if (command.action === 'read') {
      exact(command, 'action')
      return book
    }
    requireThat(revision === book.revision, 'Your notes changed. Reopen your agent and review them again.')
    if (command.action === 'remember' || command.action === 'correct') {
      requireThat(command.approved === true && kinds.includes(command.kind))
      const text = line(command.text, 240)
      requireThat(!/[\u2028\u2029\u202a-\u202e\u2066-\u2069]/u.test(text))
      const except = command.action === 'correct' ? command.id : undefined
      requireThat(!book.notes.some(n => n.text === text && n.id !== except), 'You already saved this note.')
      if (command.action === 'remember') {
        exact(command, 'action,approved,hours,kind,text')
        requireThat([1, 24, 168].includes(command.hours))
        requireThat(book.notes.length < 12, 'Forget a note before adding another.')
        book.notes.push({ id: randomUUID(), text, kind: command.kind, source: 'confirmed',
          created: now, updated: now, expires: now + hour * command.hours, paused: false })
      } else {
        exact(command, 'action,approved,id,kind,text')
        identifier(command.id)
        const note = book.notes.find(n => n.id === command.id)
        requireThat(note)
        Object.assign(note, { text, kind: command.kind, updated: now, source: 'corrected' })
      }
    } else {
      exact(command, 'action,id')
      identifier(command.id)
      const note = book.notes.find(n => n.id === command.id)
      requireThat(note)
      if (command.action === 'forget') book.notes = book.notes.filter(n => n !== note)
      else {
        requireThat(command.action === (note.paused ? 'resume' : 'pause'))
        note.paused = command.action === 'pause'
      }
    }
    persist(book)
    return book
  }
  return { current, change }
}
