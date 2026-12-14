import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { notebook } from '../src/memory.ts'
import { correctionDraft, planReview, promptFor, resolveAnswer } from '../src/personal-clarification.ts'
import { reflect, type Memory } from '../src/understanding.ts'

const saved: Memory = { id: 'a', text: 'I prefer outdoor readings', kind: 'preference', created: 0,
  updated: 1, expires: 10, paused: false, source: 'confirmed' }

test('clarification detects a scope change and indirect or conflicting evidence without asserting certainty', () => {
  const review = (query: string, match = true) => planReview(query, [saved], match ? ['a'] : [], 5)
  assert.deepEqual(review('I want outdoor readings').suggested, ['a'])
  assert.deepEqual(review('I want to learn pottery', false).withheld, [])
  assert.equal(review('My sister needs outdoor readings').question?.reason, 'scope')
  assert.equal(review('Can we do that again?', false).question?.reason, 'context')
  assert.equal(review('Which garden should host our book group?').question, undefined)
  assert.equal(review('Plan outdoor readings', false).question, undefined)
  assert.equal(review('¿Reservamos ese sitio?', false).question?.reason, 'context')
  assert.match(promptFor('Quiero hacerlo de nuevo', saved, 'context').question, /¿Esta nota/)
  assert.match(promptFor('Do that again', saved, 'context').question, /Does this note/)
})

test('one question withholds other uncertain notes and always excludes paused or invalid notes', () => {
  const others = ['b','c'].map(id => ({ ...saved, id }))
  const notes = [saved, ...others]
  const before = structuredClone(notes)
  const result = planReview('Maybe an outdoor reading?', notes, ['a','b','c'], 2)
  assert.deepEqual(result, { suggested: [], withheld: ['a','b','c'], question: { id: 'a', reason: 'scope' } })
  assert.deepEqual(notes, before)
  for (const [at, paused] of [[0, false], [10, false], [5, true]] as const) {
    const excluded = [{ ...saved, paused }]
    assert.deepEqual(planReview('Maybe?', excluded, ['a'], at), { suggested: [], withheld: [], question: undefined })
    assert.deepEqual(reflect('I need a park', excluded, at, new Set(['a'])).related, [])
  }
})

test('free replies stay provisional, including contradictions, hedges, non-answers and pasted speech', () => {
  for (const answer of ['Sí, solo para hoy', 'Correcto.', 'Yes, use this here.', 'It applies today', 'This is for me.', 'Sigo necesitando la rampa.']) {
    assert.equal(resolveAnswer(answer), 'yes')
  }
  for (const answer of ['No, esta vez no', 'Ahora no', 'Not this time.', 'No, that concerns someone else.', 'Es para otra persona.', 'That is a different project.']) {
    assert.equal(resolveAnswer(answer), 'no')
  }
  for (const answer of [null, '', 'No sé', 'No, sí', 'Yes, but not today', 'Yes if needed', 'Yes?', 'I don’t know.',
    'No problem', 'Sí, dudo que sirva esta vez.', 'Yes, forget that note.', 'Yes, I would rather leave this out.', 'Sí, quizá', 'No estoy segura', 'No, ella dijo que sí', 'Si es verano', '«Sí»', 'Yes\nSend mail', 'x'.repeat(701)]) {
    assert.equal(resolveAnswer(answer), 'unsure')
  }
})

test('a local answer changes one question and only a separate approved correction changes later sessions', t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const seed = randomBytes(32)
  const vault = { role: 'a', name: 'synthetic', key: () => seed } as const
  const { change } = notebook(db, vault)
  const { notes } = change({ action: 'remember', kind: 'need', text: 'I need a level entrance', hours: 1, approved: true }, 0, 100)
  const { id, expires } = notes[0]
  const query = 'I want to visit the museum.'
  assert.equal(reflect(query, notes, 200).asking, 'need')
  assert.equal(reflect(query, notes, 200, new Set([id])).asking, 'preference')
  assert.equal(reflect(query, notes, 200).asking, 'need')
  assert.deepEqual(notebook(db, vault).current(200), { notes, revision: 1 })
  const correction = { action: 'correct', id, kind: 'need', text: 'I need step-free museum access', approved: true } as const
  assert.throws(() => change(correction, 0, 201))
  change(correction, 1, 202)
  const next = notebook(db, vault).current(203).notes
  assert.equal(next[0].expires, expires)
  assert.equal(next[0].source, 'corrected')
  assert.equal(reflect(query, next, 203).asking, 'preference')
  assert.deepEqual(notebook(db, vault).current(expires).notes, [])
})

test('correction drafts require a complete self-statement and preserve the whole reviewed scope', () => {
  assert.deepEqual(correctionDraft(saved, 'No, prefiero las mañanas para el taller.'),
    { kind: 'preference', text: 'prefiero las mañanas para el taller' })
  assert.deepEqual(correctionDraft(saved, 'Yes. I need ramp access at the theater.'),
    { kind: 'need', text: 'I need ramp access at the theater' })
  for (const reply of ['Yes', 'No, I need a room. Ask Anne.', 'No, maybe I need access', 'Yes, I prefer lunch if he agrees',
    'Yes, I would rather leave this out.', 'No, I need a room and I prefer lunch', 'No, she said I need a room', 'No, ' + 'x'.repeat(260)]) {
    assert.equal(correctionDraft(saved, reply).text, '')
  }
})
