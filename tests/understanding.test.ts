import assert from 'node:assert/strict'
import test from 'node:test'
import { understand } from '../src/understanding.ts'

type Suggestion = { kind: 'goal' | 'preference' | 'need', text: string }

function expectSuggestions(input: string, expected: Suggestion[]) {
  const { suggestions } = understand(input)
  assert.deepEqual(suggestions.map(({ kind, text }) => ({
    kind, text: text.trim().replace(/[.,;:!?]+$/, '').trimEnd(),
  })), expected)
}

for (const [label, input, kind, text] of [
  ['English goal', 'I want to start a repair café.', 'goal', 'I want to start a repair café'],
  ['English preference', 'I prefer a small group to a large meeting.', 'preference', 'I prefer a small group to a large meeting'],
  ['English need', 'I need a room with step-free access.', 'need', 'I need a room with step-free access'],
  ['Spanish goal', 'Quiero organizar un taller de cerámica.', 'goal', 'Quiero organizar un taller de cerámica'],
  ['Spanish preference', 'Prefiero reunirme por la mañana.', 'preference', 'Prefiero reunirme por la mañana'],
  ['Spanish need', 'Necesito una sala accesible.', 'need', 'Necesito una sala accesible'],
  ['English negated goal', 'I don’t want to meet on Fridays.', 'goal', 'I don’t want to meet on Fridays'],
  ['English negated need', 'I do not need a projector.', 'need', 'I do not need a projector'],
  ['Spanish negated preference', 'No prefiero las reuniones por vídeo.', 'preference', 'No prefiero las reuniones por vídeo'],
] as const) {
  test(`retains the original words of an explicit ${label}`, () => {
    expectSuggestions(input, [{ kind, text }])
  })
}

test('separates first-person statements across a contrasting conjunction and a sentence break', () => {
  expectSuggestions('I want to arrange a visit, but I need a quiet room. I prefer Saturdays.', [
    { kind: 'goal', text: 'I want to arrange a visit' },
    { kind: 'need', text: 'I need a quiet room' },
    { kind: 'preference', text: 'I prefer Saturdays' },
  ])
})

test('recognizes an explicit Spanish subject and conjunction without losing negation', () => {
  expectSuggestions('Yo quiero organizar un intercambio; prefiero el sábado y no necesito un proyector.', [
    { kind: 'goal', text: 'Yo quiero organizar un intercambio' },
    { kind: 'preference', text: 'prefiero el sábado' },
    { kind: 'need', text: 'no necesito un proyector' },
  ])
})

test('keeps capitalization, accents, and language in separate explicit clauses', () => {
  expectSuggestions('  I NEED a quiet room.\nPrefiero quedarme aquí.  ', [
    { kind: 'need', text: 'I NEED a quiet room' },
    { kind: 'preference', text: 'Prefiero quedarme aquí' },
  ])
})

test('recognizes the speaker’s statement without attributing another speaker’s quotation', () => {
  expectSuggestions('I want to start a reading group. The note says “I need a room.”', [
    { kind: 'goal', text: 'I want to start a reading group' },
  ])
})

for (const [label, input] of [
  ['an incomplete goal', 'I want to.'],
  ['a fragment without a clear actor', 'A quiet room in the evening.'],
  ['an English third-person statement', 'The organizer needs a room and prefers Tuesdays.'],
  ['a Spanish third-person statement', 'Mi vecina necesita una sala y prefiere los lunes.'],
  ['a reported first-person need', 'My friend says I need to book a room.'],
  ['an English quotation', '"I want to organize a visit."'],
  ['a quoted example with an explicit instruction outside it', 'Read this example: «Necesito una sala».'],
  ['a Spanish quotation using a curly apostrophe as a quote mark', '‘Quiero organizar una visita’.'],
  ['a tentative goal', 'I might want to start a group.'],
  ['a question about a possible need', 'Do I need to book a room?'],
  ['a Spanish first-person question', '¿Necesito reservar una sala?'],
  ['a conditional first-person need', 'If I need a room, the library can advise me.'],
] as const) {
  test(`asks for clarification for ${label}`, () => {
    const result = understand(input)
    assert.deepEqual(result.suggestions, [])
    assert.ok(typeof result.question === 'string' && result.question.trim().length > 0)
  })
}
