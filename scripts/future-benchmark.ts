import { createHash, randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { notebook } from '../src/memory.ts'
import { planReview } from '../src/personal-clarification.ts'
import { compareNotes, personalModel } from '../src/personal-reasoning.ts'
import { line, requireThat } from '../src/policy.ts'
import type { Topic } from '../src/understanding.ts'
import { restartableWorker } from './apple-reason.mjs'

type Profile = { lang: 'es' | 'en', kind: Topic, original: string, clarified: string,
  followups: { input: string, expected: boolean }[] }
const data = readFileSync(new URL('../tests/fixtures/clarification-future.json', import.meta.url))
const hash = createHash('sha256').update(data).digest('hex')
requireThat(hash === 'be5179af303dd06dbc2f091e97fe7e2f29850a337bf75e1a12f49eca0880ed34')
const failures = { invalidResponse: 0, interrupted: 0, unavailable: 0 }
const bank: Profile[] = JSON.parse(data.toString())
requireThat(bank.length === 24 && bank.filter(item => item.lang === 'es').length === 12)
for (const item of bank) {
  requireThat(item.followups.length === 2 && item.original !== item.clarified &&
    item.followups.some(q => q.expected === true) && item.followups.some(q => q.expected === false))
  for (const q of item.followups) line(q.input, 700)
}

function arm(profile: Profile, revised: boolean, start: number) {
  const db = new DatabaseSync(':memory:')
  const secret = randomBytes(32)
  const open = () => notebook(db, { role: 'a', name: 'study', key: () => secret })
  const { kind } = profile
  const { notes: [first] } = open().change({ action: 'remember', kind, text: profile.original,
    approved: true, hours: 1 }, 0, start)
  if (revised) open().change({ action: 'correct', kind, text: profile.clarified, approved: true, id: first.id }, 1, start + 1)
  return {
    async classify(text: string) {
      const book = open()
      const current = () => book.current(Date.now())
      const { revision, notes } = current()
      requireThat(notes.length === 1 && notes[0].id === first.id && notes[0].expires === first.expires &&
        notes[0].text === (revised ? profile.clarified : profile.original))
      let matches: string[]
      try {
        matches = (await compareNotes({ action: 'compare', text, ids: [first.id], approved: true },
          revision, current, AbortSignal.timeout(25000), worker.choose)).matches
      } catch (error) {
        if (error instanceof Error && error.message.startsWith('No reliable model response.')) failures.invalidResponse++
        else if (error instanceof Error && ['AbortError', 'TimeoutError'].includes(error.name)) failures.interrupted++
        else failures.unavailable++
        return { positive: null, ask: false }
      }
      const plan = planReview(text, notes, matches, Date.now())
      requireThat(current().revision === revision)
      return { positive: matches.length === 1, ask: !!plan.question }
    },
    close() { db.close(); secret.fill(0) }
  }
}

type Decision = Awaited<ReturnType<ReturnType<typeof arm>['classify']>>
type Observation = { lang: string, expected: boolean, original: Decision, revised: Decision }
const rows: Observation[] = []
const worker = await restartableWorker(AbortSignal.timeout(600000), personalModel)
try {
  for (const [index, profile] of bank.entries()) {
    const start = Date.now() - 10
    const a = arm(profile, false, start), b = arm(profile, true, start)
    try {
      for (const [i, query] of profile.followups.entries()) {
        const first = (index + i) % 2 === 0
        const x = await (first ? a : b).classify(query.input)
        const y = await (first ? b : a).classify(query.input)
        rows.push({ lang: profile.lang, expected: query.expected, original: first ? x : y, revised: first ? y : x })
      }
    } finally { a.close(); b.close() }
  }
} finally { await worker.close() }

function summarize(group: Observation[]) {
  const count = (fn: (r: Observation) => boolean) => group.filter(fn).length
  const scores = (key: 'original' | 'revised') => ({
    correct: count(r => r[key].positive === r.expected),
    extra: count(r => r[key].positive === true && !r.expected),
    missed: count(r => r[key].positive === false && r.expected),
    errors: count(r => r[key].positive === null),
    withheld: count(r => r[key].ask),
    correctWithoutQuestion: count(r => !r[key].ask && r[key].positive === r.expected)
  })
  return { n: group.length, original: scores('original'), revised: scores('revised'),
    gains: count(r => r.original.positive !== r.expected && r.revised.positive === r.expected),
    losses: count(r => r.original.positive === r.expected && r.revised.positive !== r.expected) }
}
const all = summarize(rows)
console.log(JSON.stringify({ hash, all, failures, es: summarize(rows.filter(r => r.lang === 'es')),
  en: summarize(rows.filter(r => r.lang === 'en')) }))
if (all.original.errors || all.revised.errors) process.exitCode = 1
