import { createHash, randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { notebook } from '../src/memory.ts'
import * as first from './clarification-reference.ts'
import * as focused from '../src/personal-clarification.ts'
import { compareNotes, personalModel } from '../src/personal-reasoning.ts'
import { line, requireThat } from '../src/policy.ts'
import { kinds, type Thought } from '../src/understanding.ts'
import { restartableWorker } from './apple-reason.mjs'

type Query = { input: string, expected: boolean, ambiguous: boolean, answer: string | null }
type Profile = { lang: 'en' | 'es', note: Thought, queries: Query[] }
type Decision = 'yes' | 'no' | 'unsure' | 'error'
type Row = { lang: string, expected: boolean, ambiguous: boolean, baseline: Decision, selective: Decision,
  clarified: Decision, asked: boolean, skipped: boolean, ms: number }
requireThat(process.argv.length === 2 || (process.argv.length === 3 && process.argv[2] === '--first'))
const original = process.argv[2] === '--first'
const file = original ? 'clarification-holdout.json' : 'clarification-replication.json'
const data = readFileSync(new URL('../tests/fixtures/' + file, import.meta.url))
const hash = createHash('sha256').update(data).digest('hex')
requireThat(hash === (original
  ? 'f84f9629379c754b6f3ef15f8344a50f7de73f9e1d8fdd6c4ffd1e3260faebe8'
  : '5e2860272fd831775b8792195e733b2cf1cf648f96c3727d0aa7476862e2a7c2'))
const profiles: Profile[] = JSON.parse(data.toString())
requireThat(profiles.length === 80 && profiles.filter(p => p.lang === 'es').length === 40)
for (const { lang, note, queries } of profiles) {
  requireThat(['es', 'en'].includes(lang) && kinds.includes(note.kind) && queries.length === 4)
  line(note.text, 240)
  for (const q of queries) {
    line(q.input, 700)
    requireThat(typeof q.expected === 'boolean' && typeof q.ambiguous === 'boolean')
    if (q.answer !== null) line(q.answer, 700)
  }
}

function report(rows: Row[]) {
  const count = (test: (row: Row) => boolean) => rows.filter(test).length
  function score(key: 'baseline' | 'selective' | 'clarified') {
    const tp = count(row => row[key] === 'yes' && row.expected)
    const tn = count(row => row[key] === 'no' && !row.expected)
    return { correct: tp + tn, tp, tn, extra: count(row => row[key] === 'yes' && !row.expected),
      missed: count(row => row[key] === 'no' && row.expected), unresolved: count(row => row[key] === 'unsure'),
      withheldRelevant: count(row => row[key] === 'unsure' && row.expected),
      errors: count(row => row[key] === 'error') }
  }
  const right = (row: Row, key: 'baseline' | 'clarified') => row[key] === (row.expected ? 'yes' : 'no')
  return {
    n: rows.length, baseline: score('baseline'), selective: score('selective'), clarified: score('clarified'),
    gains: count(row => !right(row, 'baseline') && right(row, 'clarified')),
    losses: count(row => right(row, 'baseline') && !right(row, 'clarified')),
    ambiguous: count(row => row.ambiguous), asked: count(row => row.asked),
    unnecessary: count(row => row.asked && !row.ambiguous), skipped: count(row => row.skipped),
    wrongAfterReply: count(row => row.asked && row.clarified !== 'unsure' && !right(row, 'clarified'))
  }
}

const worker = await restartableWorker(AbortSignal.timeout(1200000), personalModel)
const rows: Row[] = [], reference: Row[] = []
try {
  for (const { lang, note, queries } of profiles) {
    const db = new DatabaseSync(':memory:')
    const seed = randomBytes(32)
    const vault = { role: 'a', name: 'synthetic', key: () => seed } as const
    try {
      notebook(db, vault).change({ action: 'remember', kind: note.kind, text: note.text, approved: true, hours: 1 }, 0, Date.now())
      for (const query of queries) {
        const book = notebook(db, vault)
        const current = () => book.current(Date.now())
        const { notes, revision } = current()
        requireThat(notes.length === 1 && revision === 1)
        const start = performance.now()
        let matches: string[] | undefined
        try {
          matches = (await compareNotes({ action: 'compare', text: query.input, ids: [notes[0].id], approved: true },
            revision, current, AbortSignal.timeout(25000), worker.choose)).matches
        } catch { /* Both arms must count a failed comparison. */ }
        // Identical model output for both arms. No label, reply or language
        // is supplied to the model or the question selection policy.
        const baseline = !matches ? 'error' : matches.length ? 'yes' : 'no'
        const policies = original ? [first] : [focused, first]
        for (const [index, policy] of policies.entries()) {
          const plan = matches && policy.planReview(query.input, notes, matches, Date.now())
          const asked = !!plan?.question
          const selective = asked ? 'unsure' : baseline
          const clarified = asked ? policy.resolveAnswer(query.answer) : baseline
          const target = index ? reference : rows
          target.push({ lang, expected: query.expected, ambiguous: query.ambiguous, baseline, selective, clarified,
            asked, skipped: asked && query.answer === null, ms: Math.round(performance.now() - start) })
        }
        requireThat(current().revision === revision)
      }
    } finally { db.close(); seed.fill(0) }
    if (rows.length % 80 === 0) console.log(JSON.stringify({ complete: rows.length }))
  }
} finally { await worker.close() }
const times = rows.map(r => r.ms).sort((a, b) => a - b)
console.log(JSON.stringify({ hash, all: report(rows), reference: original ? undefined : report(reference), en: report(rows.filter(r => r.lang === 'en')),
  es: report(rows.filter(r => r.lang === 'es')), ambiguous: report(rows.filter(r => r.ambiguous)),
  clear: report(rows.filter(r => !r.ambiguous)), medianMs: times[159], p95Ms: times[303] }))
if (rows.some(row => row.baseline === 'error')) process.exitCode = 1
