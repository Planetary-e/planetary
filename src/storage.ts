import { randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, realpathSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Advisor, Organizer, Role } from './contracts.ts'
import { newAdvisor } from './workflow.ts'
import { requireThat } from './policy.ts'

export const repo = fileURLToPath(new URL('../', import.meta.url))
export function runtime() {
  const root = resolve(process.env.PLANETARY_RUNTIME || resolve(repo, '../runtime'))
  mkdirSync(root, { recursive: true, mode: 0o700 })
  const canonical = realpathSync(root)
  for (const project of [repo, resolve(repo, '../resonance')]) {
    requireThat(!(canonical + sep).startsWith(resolve(project) + sep), 'Choose a runtime outside the repositories.')
  }
  return canonical
}

export function store(role: Role) {
  const dir = resolve(runtime(), 'node-' + role)
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  requireThat(realpathSync(dir) === dir)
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
  return { db, load, save({view, revision}: ReturnType<typeof load>) {
    requireThat(update.run(JSON.stringify(view), role, revision).changes === 1, 'State changed. Review again.')
  } }
}
