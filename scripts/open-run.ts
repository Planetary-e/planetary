import { randomBytes, randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { assign, digest, pairs, type Brief } from './open-briefs.ts'
import { begin, decide, applyMessage, projectMessage, inputs, text, type WorkCommand } from '../src/collaboration.ts'
import { notebook } from '../src/memory.ts'
import { prompt, reason, startReasoner, type Advice, type Context, type Task } from '../src/reason.ts'
import { requireThat } from '../src/policy.ts'
import { restartableWorker } from './apple-reason.mjs'

const seed = process.argv[2]
requireThat(process.argv.length === 3 && /^[0-9a-f]{32}$/.test(seed))
const rows = assign(seed)
const run = mkdtempSync(join(tmpdir(), 'open-study-'))
const mask = randomBytes(32).toString('hex')
const criterion = 'Give a concrete action. Make it work with the available evidence. Include a practical check or fallback.'
const worker = await restartableWorker(AbortSignal.timeout(2400000), startReasoner)
const markers: string[] = []
function screen<T>(object: T) {
  requireThat(!markers.some(x => JSON.stringify(object).includes(x)), 'Private marker detected. Stop study.')
  return object
}

function owner(role: 'a' | 'b') {
  const db = new DatabaseSync(':memory:')
  const key = randomBytes(32)
  const book = notebook(db, { role, name: 'study', key: () => key })
  const marker = randomUUID()
  markers.push(marker)
  function remember(text: string) {
    const now = Date.now()
    const { revision } = book.current(now)
    return book.change({ action: 'remember', kind: 'knowledge', text, hours: 1, approved: true },
      revision, now).notes.at(-1)!.id
  }
  remember(marker)
  return (memory: string) => {
    const id = remember(memory)
    return () => {
      const current = book.current(Date.now()).notes.find(n => n.id === id)
      requireThat(current && !current.paused)
      return current.text
    }
  }
}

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

// No sockets. Exercise the same owner decisions and projections as a single
// approved handoff, assuming the enrolled participants are authenticated.
function handoff(goal: string, answer: NonNullable<Call['answer']>) {
  const now = Date.now(), nonce = randomUUID()
  const a = begin('a', { action: 'objective', objective: goal, criteria: criterion }, now)
  const b = begin('b', { action: 'offerWork', text: 'I can contribute a local observation.', model: false }, now)
  const send = (side: 'a' | 'b', cmd?: WorkCommand) => {
    const [from,to] = side === 'a' ? [a,b] : [b,a]
    const kind = cmd ? decide(from,side,cmd,now)! : 'offer'
    const message = screen(projectMessage(from,side,kind,nonce,now))
    applyMessage(to,side === 'a' ? 'b' : 'a',message,now)
  }
  send('b')
  send('a',{ action: 'inviteWork', history: true })
  send('b',{ action: 'decideWork', accept: true, history: true })
  send('a',{ action: 'askWork', text: goal, model: true })
  send('b',{ action: 'replyWork', text: answer.proposal, source: answer.evidence, model: true })
  requireThat(a.mutual && b.mutual)
  return inputs(a,'a','combine',Date.now())
}

async function generate(row: Brief, left: () => string, right: () => string) {
  const solo = (read: () => string) => ask('plan', {
    ...inputs(begin('a',{ action: 'objective', objective: row.goal, criteria: criterion },Date.now()),'a','plan',Date.now()),
    knowledge: [read()]
  })
  const revise = (first: Call, read: () => string): Promise<Call> | Call => first.answer ?
    ask('combine', { ...handoff(row.goal,first.answer), knowledge: [read()] }) : { bytes: 0, ms: 0 }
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

const order = (i: number, n: number, label: string) => digest([mask,i,n,label])
const ranking = rows.map((_,i) => [0,1,2].sort((a,b) => order(i,a,'arm').localeCompare(order(i,b,'arm'))))
const packets = [0,1,2].map(pass => rows.map(({goal,a,b},i) => {
  const arm = ranking[i][pass]
  const notes = [...outcomes[i][arm].notes]
  if (order(i,pass,'notes')[0] < '8') notes.reverse()
  return { i, arm, contents: [goal,a,b,...notes] }
}).sort((x,y) => order(x.i,pass,'case').localeCompare(order(y.i,pass,'case'))))
const save = (name: string, data: unknown) =>
  writeFileSync(join(run,name),JSON.stringify(screen(data)), {flag:'wx',mode:0o600})
save('review.json', packets.map(pass => pass.map(x => x.contents)))
save('key.json', { seed, bank: digest(rows), map: packets.map(pass => pass.map(({i,arm}) => [i,arm])),
  stats: outcomes.map(cases => cases.map(c => c.stats)) })
console.log('Ready for masked review. No private markers detected.')
