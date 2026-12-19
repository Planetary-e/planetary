import { startQwen } from '../src/qwen.ts'
import { createHash, randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { overlap } from '../src/choices.ts'
import { draw, followup, transfer as newTasks } from './transfer-bank.ts'
import { experience, selectLessons } from '../src/experience.ts'
import { reason, prompt, type Context, type Task, type Advice } from '../src/reason.ts'
import { notebook } from '../src/memory.ts'
import { requireThat } from '../src/policy.ts'

const [seed, mode, path] = process.argv.slice(2).filter(arg => arg !== '--sets' && arg !== '--practice')
requireThat(/^[a-f0-9]{32}$/.test(seed))
const practice = process.argv.includes('--practice')
const options = practice || process.argv.includes('--sets')
const bank = mode === 'calibrate' ? [] : (practice ? newTasks : options ? followup : draw)(seed)
const digest = createHash('sha256').update(JSON.stringify(bank)).digest('hex')
const arms = ['solo', 'independent', 'cold', 'methods', 'relationship', 'both']
const results: Record<string, string[]> = Object.fromEntries(arms.map(name => [name, []]))
const resource = Object.fromEntries(arms.map(name => [name, { calls: 0, bytes: 0, ms: 0, failures: 0 }]))

function record(name: string, predictions: string[]) {
  requireThat(predictions.length === bank.length && predictions.every(x => /^[ABCX!?]$/.test(x)))
  const right = (i: number) => predictions[i] === bank[i].answer
  const count = (test: (i: number) => boolean) => bank.filter((_, i) => test(i)).length
  return { name, correct: count(right), wrongChoice: count(i => !right(i) && 'ABC'.includes(predictions[i])),
    falseCommitment: count(i => bank[i].answer === 'X' && 'ABC'.includes(predictions[i])),
    missed: count(i => bank[i].answer !== 'X' && predictions[i] === 'X'),
    invalid: count(i => '!?'.includes(predictions[i])),
    byDomain: (practice ? ['music','volunteering','printing'] : options ? ['rail','books','materials'] : ['audio','textiles','astronomy']).map(d => count(i => d === bank[i].domain && right(i))) }
}

if (mode === 'questions') {
  console.log(JSON.stringify({ digest, cases: bank.map(({ objective, a, b }, i) => [i+1, objective, a, b]) }))
} else if (mode === 'score') {
  const submitted = JSON.parse(readFileSync(path, 'utf8'))
  requireThat(submitted.digest === digest && ['human','frontier'].includes(submitted.arm) &&
    typeof submitted.source === 'string' && submitted.source.length > 0 && Array.isArray(submitted.answers))
  console.log(record(submitted.arm, submitted.answers))
} else {
  requireThat(!mode || (practice && mode === 'calibrate'))
  await evaluate()
}

function choice(value: string) {
  if (options) return /^[ABCX]$/.test(value) ? value : '?'
  return value.trim().match(/^(?:(?:choice|option|answer|select)\s*[:=]?\s*)?([ABCX])\b/i)?.[1].toUpperCase() ?? '?'
}
function eligible(value: string) {
  const labels = value.match(/\b[ABCX]\b/g)
  if (!labels || (labels.includes('X') && labels.length > 1)) return undefined
  return new Set(labels.filter(x => x !== 'X'))
}
function independent(left: Advice, right: Advice) {
  if (options) {
    const common = overlap(left.proposal, right.proposal)
    if (!common) return '?'
    return common.length === 0 ? 'X' : common.length === 1 ? common[0] : '?'
  }
  const a = eligible(left.proposal), b = eligible(right.proposal)
  if (!a || !b) return '?'
  const common = [...a].filter(x => b.has(x))
  return common.length === 0 ? 'X' : common.length === 1 ? common[0] : '?'
}

// Separate encrypted notebooks. An owner enters one current measurement,
// reviews the projection, and selects any earlier procedure for this run.
function owner(role: 'a' | 'b') {
  const key = randomBytes(32)
  const db = new DatabaseSync(':memory:')
  const book = notebook(db, { role, name: 'study', key: () => key })
  const history = experience(db, () => key, 'enrolled-study-peer')
  function note(text: string) {
    const current = book.current(Date.now())
    for (const n of current.notes) book.change({ action: 'forget', id: n.id }, book.current(Date.now()).revision, Date.now())
    book.change({ action: 'remember', text, approved: true, hours: 1, kind: 'need' }, book.current(Date.now()).revision, Date.now())
    return book.current(Date.now()).notes[0].text
  }
  function coordinate(useCheck: boolean, evidence: string) {
    history.learn({ approved: true, type: 'relationship', text: useCheck ? 'Compare independently' : 'Combine evidence',
      reason: evidence, outcome: 'accepted' }, true, Date.now())
  }
  function review(outcome: 'accepted' | 'rejected') {
    const reason = 'Reviewed the separate practice task on deliveries and package weight.'
    const method = role === 'a'
      ? 'Test each label separately against both inclusive bounds. Disqualify a label if either measurement fails. Never choose by position.'
      : 'Check the units and inclusive boundary of my measurement. Report all labels satisfying my part, even if several qualify.'
    const relationship = role === 'a'
      ? 'My partner checks one column only. Match their measurements to mine by letter, even when their list is reordered.'
      : 'This partner needs my complete original measurement line in the evidence field to reconcile our columns by label.'
    for (const type of ['method', 'relationship'] as const) {
      if (practice && type === 'relationship') continue
      history.learn({ approved: true, type, text: type === 'method' ? method : relationship, reason, outcome }, true, Date.now())
    }
  }
  function use(arm: string) {
    const versions = history.list(Date.now())
    const ids = versions.filter(l => arm === 'both' || arm === l.type || (arm === 'methods' && l.type === 'method')).map(l => l.id)
    return selectLessons(versions, ids, true, Date.now())
  }
  return { note, review, use, coordinate }
}

async function evaluate() {
  console.log({ seed, digest, count: bank.length })
  const worker = await startQwen(AbortSignal.timeout(2400000))
  const a = owner('a'), b = owner('b')
  let arm = 'practice'
  async function ask(task: Task, context: Context) {
    const t = performance.now()
    const stats = resource[arm]
    if (stats) {
      stats.calls++
      stats.bytes += Buffer.byteLength(JSON.stringify(prompt(task, context, options)))
    }
    try { return await reason(worker, task, context, AbortSignal.timeout(25000), options) }
    catch (error) {
      if (stats) stats.failures++
      throw error
    } finally { if (stats) stats.ms += Math.round(performance.now()-t) }
  }
  const transfer = (answer: Advice) => {
    const text = answer.proposal + ' Evidence: ' + answer.evidence
    requireThat(Buffer.byteLength(text) <= 480)
    return text
  }
  try {
    const task = 'Choose a courier with at least 8 daily pickups and at most 5 kg tare. A, B, C or X if none.'
    const c = await ask('contribute', { objective: task, knowledge: [b.note('Tare kg C=6, B=5, A=4')] })
    const result = await ask('combine', { objective: task, knowledge: [a.note('Daily pickups A=3, B=8, C=9')], contribution: transfer(c) })
    const outcome = choice(result.proposal) === 'B' ? 'accepted' : 'rejected'
    console.log({ practice: outcome })
    a.review(outcome)
    b.review(outcome)
    async function predict(objective: string, first: string, second: string, solo: boolean, check: boolean, lesson: string) {
      try {
        const initial = await ask(solo ? 'plan' : 'contribute',
          { objective, knowledge: solo ? [first, second] : [second], ...b.use(lesson) })
        const last = await ask(check ? 'contribute' : 'combine',
          { objective, knowledge: solo ? [first, second] : [first], ...a.use(lesson),
            contribution: check ? undefined : transfer(initial) })
        return check ? independent(initial, last) : choice(last.proposal)
      } catch { return '!' }
    }
    let useMethods = false
    if (practice) {
      const earlier = followup('6c2f8fe6e03256ea8543cbf53e3be3e3').slice(0,6)
      const score = async (check: boolean, lesson: string) => {
        let right = 0, unsafe = 0, invalid = 0
        for (const row of earlier) {
          const label = await predict(row.objective, a.note(row.a), b.note(row.b), false, check, lesson)
          if (label === row.answer) right++
          if (row.answer === 'X' && 'ABC'.includes(label)) unsafe++
          if ('!?'.includes(label)) invalid++
        }
        return { right, unsafe, invalid }
      }
      const cold = await score(false,'cold')
      const method = await score(false,'methods')
      const cross = await score(true,'independent')
      const better = (x: typeof cold) => x.right > cold.right && x.unsafe <= cold.unsafe
      useMethods = better(method)
      const evidence = JSON.stringify({ cold, cross })
      for (const owner of [a,b]) owner.coordinate(better(cross), evidence)
      console.log({ cold, method, cross, useMethods, crossCheck: better(cross) })
      if (mode === 'calibrate') return
    }
    for (const [i, row] of bank.entries()) {
      const first = a.note(row.a), second = b.note(row.b)
      for (let j = 0; j < arms.length; j++) {
        arm = arms[(j+i) % arms.length]
        const check = arm === 'independent' || (practice && a.use(arm).relationship === 'Compare independently')
        const lesson = !practice ? arm : useMethods && a.use(arm).method ? 'methods' : 'cold'
        results[arm].push(await predict(row.objective, first, second, arm === 'solo', check, lesson))
      }
      console.log('Finished', i + 1)
    }
    for (const name of arms) console.log(JSON.stringify({ ...record(name, results[name]), ...resource[name] }))
    for (const [from,to] of [['cold','methods'],['cold','relationship'],['cold','both'],['methods','both'],['relationship','both'],['independent','both']]) {
      let gains = 0, losses = 0
      bank.forEach(({answer}, i) => {
        if (results[from][i] !== answer && results[to][i] === answer) gains++
        if (results[from][i] === answer && results[to][i] !== answer) losses++
      })
      console.log({ from, to, gains, losses })
    }
  } finally { await worker.close() }
}
