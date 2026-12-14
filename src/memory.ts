import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { exact, identifier } from './connection.ts'
import { hour, line, requireThat } from './policy.ts'
import { kinds, type Memory, type MemoryCommand, type Notebook } from './understanding.ts'

// One notebook per owner workspace. Its revision is independent of task
// activity. No notebook contents travel with a project or a peer packet.
export function notebook(db: DatabaseSync) {
  db.exec(`PRAGMA secure_delete = ON;
    CREATE TABLE IF NOT EXISTS personal_notes (
      singleton INTEGER PRIMARY KEY CHECK(singleton=1), revision INTEGER NOT NULL, notes TEXT NOT NULL
    ) STRICT;
    INSERT OR IGNORE INTO personal_notes VALUES (1, 0, '[]');`)
  const read = db.prepare('SELECT revision, notes FROM personal_notes WHERE singleton=1')
  const write = db.prepare('UPDATE personal_notes SET revision=revision+1, notes=? WHERE singleton=1 AND revision=?')
  function persist(book: Notebook) {
    requireThat(write.run(JSON.stringify(book.notes), book.revision).changes === 1)
    book.revision++
  }
  function current(now: number): Notebook {
    const row = read.get()!
    const all: Memory[] = JSON.parse(String(row.notes))
    const notes = all.filter(n => n.updated <= now && now < n.expires)
    const book = { revision: Number(row.revision), notes }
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
