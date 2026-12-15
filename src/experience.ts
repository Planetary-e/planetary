import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { exact, identifier } from './connection.ts'
import { hour, line, requireThat } from './policy.ts'

export type Lesson = {
  id: string, type: 'method' | 'relationship', text: string, reason: string,
  reviewed: number, expires: number, outcome: 'accepted' | 'rejected'
}
type Review = Pick<Lesson, 'type' | 'text' | 'reason' | 'outcome'> & { approved: true }

// Only owner-written process feedback. No transcript, automatic extraction,
// data-sharing grant, model executable, or permission to contact someone.
export function experience(db: DatabaseSync, key: (existing: boolean) => Buffer, binding: string) {
  db.exec('CREATE TABLE IF NOT EXISTS lessons (id TEXT PRIMARY KEY, expires INTEGER, sealed BLOB) STRICT')
  const remove = db.prepare('DELETE FROM lessons WHERE id=?')
  const aad = (id: string, expires: number) => Buffer.from(JSON.stringify(['planetary.lesson', 1, id, expires]))
  function list(now: number): Lesson[] {
    db.prepare('DELETE FROM lessons WHERE expires<=?').run(now)
    const rows = db.prepare('SELECT * FROM lessons ORDER BY rowid DESC').all()
    if (!rows.length) return []
    const secret = key(true)
    return rows.flatMap(row => {
      const sealed = Buffer.from(row.sealed as Uint8Array)
      const cipher = createDecipheriv('aes-256-gcm', secret, sealed.subarray(0, 12))
      cipher.setAAD(aad(String(row.id), Number(row.expires)))
      cipher.setAuthTag(sealed.subarray(-16))
      const { peer, lesson } = JSON.parse(Buffer.concat([cipher.update(sealed.subarray(12, -16)), cipher.final()]).toString())
      requireThat(lesson.reviewed <= now && lesson.id === row.id && lesson.expires === row.expires)
      return peer && peer !== binding ? [] : [lesson as Lesson]
    })
  }
  function learn(review: Review, mutual: boolean, now: number) {
    exact(review, 'approved,outcome,reason,text,type')
    requireThat(review.approved === true && ['accepted', 'rejected'].includes(review.outcome))
    requireThat(review.type === 'method' || (review.type === 'relationship' && mutual && binding))
    requireThat(list(now).length < 16, 'Forget an earlier version first.')
    const id = randomUUID(), expires = now + 24 * hour
    const lesson: Lesson = { id, expires, reviewed: now, type: review.type, text: line(review.text, 240),
      reason: line(review.reason, 180), outcome: review.outcome }
    const nonce = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', key(false), nonce)
    cipher.setAAD(aad(id, expires))
    const bytes = cipher.update(JSON.stringify({ peer: review.type === 'relationship' ? binding : null, lesson }))
    db.prepare('INSERT INTO lessons VALUES (?,?,?)').run(id, expires,
      Buffer.concat([nonce, bytes, cipher.final(), cipher.getAuthTag()]))
    return lesson
  }
  function forget(id: string) {
    identifier(id)
    requireThat(remove.run(id).changes === 1)
  }
  return { list, learn, forget }
}

export function selectLessons(available: Lesson[], ids: string[], mutual: boolean, now: number) {
  requireThat(Array.isArray(ids) && ids.length <= 2)
  const selected: { method?: string, relationship?: string } = {}
  for (const id of ids) {
    identifier(id)
    const lesson = available.find(item => item.id === id)
    requireThat(lesson && lesson.reviewed <= now && now < lesson.expires &&
      (lesson.type === 'method' || mutual) && !selected[lesson.type])
    selected[lesson.type] = lesson.text
  }
  return selected
}
