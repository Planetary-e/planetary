import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { exact, identifier } from './connection.ts'
import { hour, line, requireThat } from './policy.ts'

export type Lesson = {
  id: string, type: 'method' | 'relationship', text: string, reason: string,
  reviewed: number, expires: number, outcome: 'accepted' | 'rejected',
  lineage?: string, replaces?: string, replacedBy?: string, withdrawn?: true
}
type Review = Pick<Lesson, 'type' | 'text' | 'reason' | 'outcome'> & { approved: true }
type Correction = Pick<Review, 'approved' | 'text' | 'reason'>
const missing = 'This lesson changed or expired. Clear any copied draft, ask the owner for current terms and review your private inputs again.'
const active = (l: Lesson) => !l.replacedBy && !l.withdrawn

// Only owner-written process feedback. No transcript, automatic extraction,
// data-sharing grant, model executable, or permission to contact someone.
export function experience(db: DatabaseSync, key: (existing: boolean) => Buffer, binding: string) {
  db.exec('CREATE TABLE IF NOT EXISTS lessons (id TEXT PRIMARY KEY, expires INTEGER, sealed BLOB) STRICT')
  const remove = db.prepare('DELETE FROM lessons WHERE id=?')
  const aad = (id: string, expires: number) => Buffer.from(JSON.stringify(['planetary.lesson', 1, id, expires]))
  function read(now?: number): Lesson[] {
    if (now !== undefined) db.prepare('DELETE FROM lessons WHERE expires<=?').run(now)
    const rows = db.prepare('SELECT * FROM lessons ORDER BY rowid DESC').all()
    if (!rows.length) return []
    const secret = key(true)
    return rows.flatMap(row => {
      const sealed = Buffer.from(row.sealed as Uint8Array)
      const cipher = createDecipheriv('aes-256-gcm', secret, sealed.subarray(0, 12))
      cipher.setAAD(aad(String(row.id), Number(row.expires)))
      cipher.setAuthTag(sealed.subarray(-16))
      const { peer, lesson } = JSON.parse(Buffer.concat([cipher.update(sealed.subarray(12, -16)), cipher.final()]).toString())
      requireThat((now === undefined || lesson.reviewed <= now) && lesson.id === row.id && lesson.expires === row.expires)
      return peer && peer !== binding ? [] : [lesson as Lesson]
    })
  }
  function versions(now: number) { requireThat(Number.isSafeInteger(now)); return read(now) }
  function list(now: number) { return versions(now).filter(active) }
  function seal(lesson: Lesson, existing: boolean) {
    const nonce = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', key(existing), nonce)
    cipher.setAAD(aad(lesson.id, lesson.expires))
    const bytes = cipher.update(JSON.stringify({ peer: lesson.type === 'relationship' ? binding : null, lesson }))
    return Buffer.concat([nonce, bytes, cipher.final(), cipher.getAuthTag()])
  }
  function insert(lesson: Lesson) {
    db.prepare('INSERT INTO lessons VALUES (?,?,?)').run(lesson.id, lesson.expires, seal(lesson, !!lesson.replaces))
    return lesson
  }
  function learn(review: Review, mutual: boolean, now: number) {
    exact(review, 'approved,outcome,reason,text,type')
    requireThat(review.approved === true && ['accepted', 'rejected'].includes(review.outcome))
    requireThat(review.type === 'method' || (review.type === 'relationship' && mutual && binding))
    requireThat(versions(now).length < 16, 'Forget an earlier version first.')
    return insert({ id: randomUUID(), expires: now + 24 * hour, reviewed: now, type: review.type,
      text: line(review.text, 240), reason: line(review.reason, 180), outcome: review.outcome })
  }

  // Retirement belongs to the predecessor itself. Deleting any later
  // version cannot revive it. The links and status stay inside the seal.
  function revise(id: string, correction: Correction | null, mutual: boolean, now: number) {
    identifier(id)
    db.exec('SAVEPOINT revise_lesson')
    try {
      const all = versions(now)
      const old = all.find(v => v.id === id)
      requireThat(old && active(old), missing)
      let next: Lesson | undefined
      if (correction) {
        exact(correction, 'approved,reason,text')
        requireThat(correction.approved === true && (old.type === 'method' || (mutual && binding)))
        requireThat(all.length < 16, 'Forget an earlier version first.')
        next = insert({ id: randomUUID(), lineage: old.lineage ?? old.id, replaces: old.id,
          type: old.type, outcome: old.outcome,
          reviewed: now, expires: old.expires, text: line(correction.text, 240), reason: line(correction.reason, 180) })
      }
      const retired: Lesson = next ? { ...old, replacedBy: next.id } : { ...old, withdrawn: true }
      requireThat(db.prepare('UPDATE lessons SET sealed=? WHERE id=?').run(seal(retired, true), id).changes === 1)
      db.exec('RELEASE revise_lesson')
      return next
    } catch (error) {
      db.exec('ROLLBACK TO revise_lesson; RELEASE revise_lesson')
      throw error
    }
  }
  function replace(id: string, correction: Correction, mutual: boolean, now: number) {
    requireThat(!!correction)
    return revise(id, correction, mutual, now)!
  }
  function withdraw(id: string, now: number) { revise(id, null, false, now) }
  function forget(id: string) {
    identifier(id)
    requireThat(read().some(v => v.id === id), missing)
    requireThat(remove.run(id).changes === 1)
  }
  return { list, versions, learn, replace, withdraw, forget }
}

export function selectLessons(available: Lesson[], ids: string[], mutual: boolean, now: number) {
  requireThat(Array.isArray(ids) && ids.length <= 2)
  const selected: { method?: string, relationship?: string } = {}
  for (const id of ids) {
    identifier(id)
    const lesson = available.find(item => item.id === id)
    requireThat(lesson && active(lesson) && lesson.reviewed <= now && now < lesson.expires &&
      (lesson.type === 'method' || mutual) && !selected[lesson.type], missing)
    selected[lesson.type] = lesson.text
  }
  return selected
}
