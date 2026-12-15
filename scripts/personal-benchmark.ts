import { DatabaseSync } from 'node:sqlite'
import { notebook } from '../src/memory.ts'
import { restartableWorker } from './model-worker.mjs'
import { createHash, randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { compareNotes, personalModel } from '../src/personal-reasoning.ts'
import { reflect, type Thought } from '../src/understanding.ts'
import { line, requireThat } from '../src/policy.ts'

type Step = { input: string, expected: number[], save?: Thought }
type Profile = { lang: 'es' | 'en', steps: Step[] }
const data = readFileSync(new URL('../tests/fixtures/personal-holdout.json', import.meta.url))
const hash = createHash('sha256').update(data).digest('hex')
requireThat(hash === '09cfca0967d1e3b24d218370133467adafb8978f1cbfd23dac0230efddd3ca1f')
const profiles: Profile[] = JSON.parse(data.toString())
requireThat(profiles.length === 32)
for (const { steps } of profiles) {
  requireThat(steps.length === 4)
  for (const [i, step] of steps.entries()) {
    line(step.input, 700)
    if (step.save) line(step.save.text, 240)
    requireThat(new Set(step.expected).size === step.expected.length &&
      step.expected.every(j => j < i && steps[j].save))
  }
}

function score(expected: string[], selected: string[]) {
  const tp = selected.filter(id => expected.includes(id)).length
  return { exact: Number(tp === expected.length && tp === selected.length),
    tp, fp: selected.length - tp, fn: expected.length - tp,
    empty: Number(!expected.length), abstainedCorrectly: Number(!expected.length && !selected.length) }
}
type Score = ReturnType<typeof score>
type Observation = { turn: number, lang: string, none: Score, rules: Score, latest: Score, semantic: Score,
  error: boolean, ms: number }
const rows: Observation[] = []
const worker = await restartableWorker(AbortSignal.timeout(900000), personalModel)
try {
  for (const { lang, steps } of profiles) {
    const db = new DatabaseSync(':memory:')
    const seed = randomBytes(32)
    const ids: string[] = []
    for (const [i, step] of steps.entries()) {
      const book = notebook(db, { role: 'a', name: 'synthetic', key: () => seed })
      const { revision, notes } = book.current(Date.now())
      requireThat(notes.length === revision)
      if (i) {
        const baseline = reflect(step.input, notes, Date.now()).related.map(n => n.id)
        const start = performance.now()
        let matches: string[] = [], error = false
        try {
          const result = await compareNotes({ action: 'compare', text: step.input,
            ids: notes.map(n => n.id), approved: true }, notes.length,
          () => ({ notes, revision: notes.length }), AbortSignal.timeout(25000), worker.choose)
          matches = result.matches
        } catch { error = true } // Score failed comparisons as no recall, never drop a row.
        const expected = step.expected.map(j => ids[j])
        // Each pair has a fresh model session. Restrict its independent
        // decisions to the newest confirmed note to isolate the history effect.
        const latest = score(expected, matches.filter(id => id === notes.at(-1)?.id))
        const semantic = score(expected, matches)
        if (error) {
          latest.exact = semantic.exact = 0
          latest.abstainedCorrectly = semantic.abstainedCorrectly = 0
        }
        rows.push({ lang, turn: i + 1, error, ms: Math.round(performance.now() - start),
          none: score(expected, []), rules: score(expected, baseline), latest, semantic })
      }
      // Owner confirms the note only after the current conversation has been scored.
      if (step.save) {
        const saved = book.change({ ...step.save, action: 'remember', hours: 1, approved: true }, revision, Date.now())
        ids[i] = saved.notes.at(-1)!.id
      }
    }
    seed.fill(0)
    db.close()
  }
} finally { await worker.close() }

function report(group: Observation[]) {
  const scores = (key: 'none' | 'rules' | 'latest' | 'semantic') => {
    const sums = score([], [])
    for (const k of Object.keys(sums) as (keyof Score)[]) sums[k] = group.reduce((a, r) => a + r[key][k], 0)
    return sums
  }
  return { n: group.length, none: scores('none'), rules: scores('rules'), latest: scores('latest'), semantic: scores('semantic'),
    historyGains: group.filter(r => !r.latest.exact && r.semantic.exact).length,
    historyLosses: group.filter(r => r.latest.exact && !r.semantic.exact).length,
    gains: group.filter(r => !r.rules.exact && r.semantic.exact).length,
    losses: group.filter(r => r.rules.exact && !r.semantic.exact).length,
    errors: group.filter(r => r.error).length }
}
const times = rows.map(r => r.ms).sort((a, b) => a - b)
console.log(JSON.stringify({ hash, all: report(rows), turn: [2,3,4].map(t => report(rows.filter(r => r.turn === t))),
  en: report(rows.filter(r => r.lang === 'en')), es: report(rows.filter(r => r.lang === 'es')),
  medianMs: times[47], p95Ms: times[91] }))
if (rows.some(r => r.error)) process.exitCode = 1
