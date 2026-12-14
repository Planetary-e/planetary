import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { randomBytes } from 'node:crypto'
import { notebook as openNotebook } from '../src/memory.ts'
import { hour } from '../src/policy.ts'
import { reflect, type MemoryCommand } from '../src/understanding.ts'

const save = { action: 'remember', kind: 'preference', text: 'Prefiero las mañanas', approved: true, hours: 1 } as const
const read = { action: 'read' } as const

test('only explicit scoped learning is permitted and correction cannot renew or resume', t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const { change } = notebook(db)
  for (const bad of [{ approved: false }, { approved: 1 }, { kind: 'grant' }, { hours: 2 },
    { text: '' }, { text: 'no\nshare' }, { text: 'a'.repeat(241) }, { expires: Infinity },
    { recipient: 'peer' }, { source: 'message' }, { action: 'contact' }]) {
    assert.throws(() => change({ ...save, ...bad } as MemoryCommand, 0, 100))
  }
  const { notes: [first] } = change(save, 0, 100)
  assert.equal(first.expires, hour + 100)
  assert.throws(() => change(save, 1, 150))
  const id = first.id
  assert.throws(() => change({ action: 'forget', id }, 0, 150))
  change({ action: 'pause', id }, 1, 200)
  const corrected = change({ action: 'correct', id, approved: true, kind: 'need', text: 'Necesito las tardes' }, 2, 300)
  assert.deepEqual(corrected.notes, [{ ...first, paused: true, updated: 300, source: 'corrected', kind: 'need', text: 'Necesito las tardes' }])
  assert.equal(change({ action: 'resume', id }, 3, 400).notes[0].expires, first.expires)
  assert.deepEqual(change(read, undefined, first.expires).notes, [])
  assert.deepEqual(change(read, undefined, 500).notes, [])
  assert.throws(() => change({ action: 'resume', id }, 4, 500))
})

test('personal follow-up uses relevant approved notes, handles disagreement and respects withdrawal', t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const { change } = notebook(db)
  const { notes } = change(save, 0, 100)
  const id = notes[0].id
  const input = 'Prefiero las tardes.'
  assert.match(reflect(input, notes, 100).question!, /ambas/)
  assert.deepEqual(reflect('Quiero cultivar un huerto.', notes, 100).related, [])
  assert.deepEqual(reflect(input, notes, 100 + hour).related, [])
  assert.deepEqual(reflect(input, notes, 99).related, [])
  const paused = change({ action: 'pause', id }, 1, 200)
  assert.deepEqual(reflect(input, paused.notes, 200).related, [])
  const forgotten = change({ action: 'forget', id }, 2, 300)
  assert.deepEqual(forgotten.notes, [])
  assert.deepEqual(notebook(db).current(350).notes, [])
  assert.ok(!JSON.stringify(db.prepare('SELECT * FROM personal_vault').all()).includes(save.text))
})

test('remembered needs change the next question without replacing current statements', t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const { change } = notebook(db)
  const { notes } = change({ ...save, kind: 'need', text: 'I need an accessible room for repair workshops' }, 0, 100)
  const goal = 'I want to host a repair café.'
  const before = reflect(goal, [], 101), after = reflect(goal, notes, 101)
  assert.match(before.question!, /need/)
  assert.match(after.question!, /prefer/)
  assert.deepEqual(before.suggestions, after.suggestions)
  assert.equal(after.related.length, 1)
})

test('a pasted report stays out of learning and the owner can clarify in a new turn', () => {
  const report = 'My coworker wrote:\nI need PRIVATE_CONTENT.'
  assert.deepEqual(reflect(report, [], 0).suggestions, [])
  const conversation = reflect([report, 'I want to host a reading group.'], [], 0)
  assert.deepEqual(conversation.suggestions, [{ kind: 'goal', text: 'I want to host a reading group' }])
  assert.match(conversation.question, /need/)
})

test('personal vocabulary carries over in the same workspace with no inferred permission', t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const { change } = notebook(db)
  const { notes } = change({ ...save, kind: 'need', text: 'Necesito ayuda con la cerámica' }, 0, 100)
  const reflection = reflect('Quiero aprender cerámica', notes, 102)
  assert.equal(reflection.related.length, 1)
  assert.match(reflection.question, /preferirías/)
  assert.deepEqual(Object.keys(reflection).sort(), ['asking', 'question', 'related', 'suggestions'])
  assert.deepEqual(reflect('Quiero aprender fotografía.', notes, 102).related, [])
})

test('short answers inherit only the question asked and stay clearly provisional', () => {
  for (const [goal, need, preference] of [
    ['Quiero organizar un taller.', 'Una sala tranquila.', 'Por las mañanas.'],
    ['I want to host a workshop.', 'A quiet room.', 'In the morning.']
  ]) {
    const first = reflect(goal, [], 0)
    assert.equal(first.asking, 'need')
    const answer = { text: need, answering: first.asking }
    const second = reflect([goal, answer], [], 0)
    assert.equal(second.asking, 'preference')
    const last = reflect([goal, answer, { text: preference, answering: second.asking }], [], 0)
    assert.equal(last.asking, undefined)
    assert.deepEqual(last.suggestions.slice(1), [
      { kind: 'need', text: need.slice(0, -1), inferred: true },
      { kind: 'preference', text: preference.slice(0, -1), inferred: true }
    ])
    assert.deepEqual(reflect(need, [], 0).suggestions, [])
    assert.deepEqual(reflect([goal, { text: 'Maybe a room?', answering: 'need' }], [], 0).suggestions, first.suggestions)
  }
})

function notebook(db: DatabaseSync) {
  return openNotebook(db, { role: 'a', name: 'test', key: () => testKey })
}
const testKey = randomBytes(32)
