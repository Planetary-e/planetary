import { startQwen } from '../src/qwen.ts'
import { randomBytes } from 'node:crypto'
import { owner, handoff, screen } from './study-owners.ts'
import { mkdtempSync } from 'node:fs'
import { maskStudy } from './study-mask.ts'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { assign, digest, pairs, type Brief } from './open-briefs.ts'
import { begin, inputs, text } from '../src/collaboration.ts'
import { prompt, reason, type Advice, type Context, type Task } from '../src/reason.ts'
import { requireThat } from '../src/policy.ts'
import { restartableWorker } from './model-worker.mjs'

const seed = process.argv[2]
requireThat(process.argv.length === 3 && /^[0-9a-f]{32}$/.test(seed))
const rows = assign(seed)
const run = mkdtempSync(join(tmpdir(), 'open-study-'))
const mask = randomBytes(32).toString('hex')
const criterion = 'Give a concrete action. Make it work with the available evidence. Include a practical check or fallback.'
const worker = await restartableWorker(AbortSignal.timeout(2400000), startQwen)
type Call = { bytes: number, ms: number, answer?: Pick<Advice,'proposal'|'evidence'> }
async function ask(job: Task, context: Context): Promise<Call> {
  const bytes = Buffer.byteLength(JSON.stringify(screen(prompt(job,context))))
  const start = performance.now()
  let raw
  try { raw = await reason(worker,job,context,AbortSignal.timeout(25000)) }
  catch { return { bytes, ms: Math.round(performance.now()-start) } }
  screen(raw)
  // The study simulates approval of these two synthetic fields only. An
  // over-limit proposal is a failed attempt. Never truncate or retry.
  const ms = Math.round(performance.now()-start)
  try {
    return { bytes, ms, answer: { proposal: text(raw.proposal), evidence: text(raw.evidence,140) } }
  } catch { return { bytes, ms } }
}

async function generate(row: Brief, left: () => string, right: () => string) {
  const solo = (read: () => string) => ask('plan', {
    ...inputs(begin('a',{ action: 'objective', objective: row.goal, criteria: criterion },Date.now()),'a','plan',Date.now()),
    knowledge: [read()]
  })
  const revise = (first: Call, read: () => string): Promise<Call> | Call => first.answer ?
    ask('combine', { ...handoff(row.goal,first.answer,criterion), knowledge: [read()] }) : { bytes: 0, ms: 0 }
  const reverse = (row.round + row.pair) % 2 === 1
  const first = await solo(reverse ? right : left)
  const second = await solo(reverse ? left : right)
  const next = await revise(second, reverse ? right : left)
  const last = await revise(first, reverse ? left : right)
  const [a,b,ab,ba] = reverse ? [second,first,next,last] : [first,second,last,next]
  return [[a,b], [a,ab], [ba,b]].map((calls,policy) => {
    const handoff = policy === 1 ? a.answer : policy === 2 ? b.answer : undefined
    const failed = calls.some(c => !c.answer)
    const notes = failed ? [] : calls.map(c => c.answer!.proposal + ' [' + c.answer!.evidence + ']')
    return { notes, stats: { failed, calls: calls.filter(c => c.bytes).length,
      bytes: calls[0].bytes + calls[1].bytes, ms: calls[0].ms + calls[1].ms,
      sent: handoff ? Buffer.byteLength(handoff.proposal + handoff.evidence) : 0 } }
  })
}

console.log({ run, seed, bank: digest(rows), cases: rows.length })
const owners = pairs.map(() => [owner('a'),owner('b')])
const outcomes: Awaited<ReturnType<typeof generate>>[] = []
try {
  for (const [i,row] of rows.entries()) {
    const [a,b] = owners[row.pair]
    outcomes.push(await generate(row,a(row.a),b(row.b)))
    console.log('Completed',i+1)
  }
} finally { await worker.close() }

maskStudy(run,seed,mask,rows,outcomes)
console.log('Ready for masked review. No private markers detected.')
