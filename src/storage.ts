import { randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { resolve } from 'node:path'
import { nodeDirectory } from './runtime.ts'
export { repo, runtime } from './runtime.ts'
import type { Advisor, Organizer, Role } from './contracts.ts'
import { disconnect } from './connection.ts'
import { newAdvisor } from './workflow.ts'
import { requireThat } from './policy.ts'

export function store(role: Role) {
  const dir = nodeDirectory(role)
  const db = new DatabaseSync(resolve(dir, 'planetary-demo.sqlite'))
  const schema = db.prepare('PRAGMA user_version').get()!.user_version
  if (schema === 0) db.exec(`
    BEGIN;
    CREATE TABLE profile (role TEXT PRIMARY KEY, revision INTEGER, snapshot TEXT) STRICT;
    PRAGMA user_version = 1;
    COMMIT;
  `)
  else requireThat(schema === 1, 'Unknown database version.')
  if (!db.prepare('SELECT role FROM profile').get()) {
    db.prepare('INSERT INTO profile VALUES (?, 0, ?)').run(role,
      JSON.stringify(role === 'b' ? newAdvisor() : role === 'c' ? { role, next: randomUUID() } : { role }))
  }
  const read = db.prepare('SELECT revision, snapshot FROM profile WHERE role=?')
  const update = db.prepare('UPDATE profile SET revision=revision+1, snapshot=? WHERE role=? AND revision=?')
  function load() {
    const row = read.get(role)
    requireThat(row, 'Wrong node store.')
    const view = JSON.parse(String(row.snapshot)) as Organizer | Advisor | { role: 'c', next?: string }
    requireThat(view.role === role)
    return { view, revision: Number(row.revision) }
  }
  function save({view, revision}: ReturnType<typeof load>) {
    requireThat(update.run(JSON.stringify(view), role, revision).changes === 1, 'State changed. Review again.')
  }

  // Local-only trust generation. Keep it out of owner views, wire records,
  // discovery and model inputs. No earlier invitation or grant transfers.
  db.exec('CREATE TABLE IF NOT EXISTS pairing (role TEXT PRIMARY KEY, binding TEXT NOT NULL, caller TEXT) STRICT')
  const binding = db.prepare('SELECT binding, caller FROM pairing WHERE role=?')
  const replace = db.prepare('INSERT OR REPLACE INTO pairing VALUES (?, ?, ?)')
  function bind(next: string, caller?: string) {
    if (role === 'c') return
    const previous = binding.get(role)
    const changed = previous?.binding !== next
    if (!changed && (!caller || caller === previous?.caller)) return
    db.exec('BEGIN IMMEDIATE')
    try {
      const state = load()
      const v = state.view
      const before = JSON.stringify(v)
      const removedOffer = v.role === 'b' && !!v.offer && changed
      if (v.role === 'b') {
        disconnect(v, 'withdrawn')
        delete v.connection
        // A new caller enrollment invalidates old connections, but a
        // still-public offer remains available to the same pinned client.
        if (changed) {
          delete v.offer
          delete v.canceledInvites
        }
      }
      if (v.role === 'a' && v.project) {
        const p = v.project
        delete p.offer
        delete p.searched
        if (p.connection || p.ask || p.contacting) {
          if (p.connection && ['inviting', 'pending', 'connected'].includes(p.connection.status)) {
            p.trustLost = true
            p.connection.status = 'withdrawn'
          }
          p.result = { status: 'withdrawn' }
          delete p.contacting
        }
      }
      if (changed || JSON.stringify(v) !== before) save(state)
      replace.run(role, next, caller ?? null)
      db.exec('COMMIT')
      return removedOffer
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  return { db, load, save, bind }
}
