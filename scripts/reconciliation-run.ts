import { randomBytes } from 'node:crypto'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { restartableWorker } from './model-worker.mjs'
import { digest } from './open-briefs.ts'
import { assignPlans } from './reconciliation-bank.ts'
import { owner, handoff, screen } from './study-owners.ts'
import { maskStudy } from './study-mask.ts'
import { reason, startReasoner, type Context } from '../src/reason.ts'
import { revise, orders } from '../src/reconciliation.ts'
import { text } from '../src/collaboration.ts'
import { requireThat } from '../src/policy.ts'
import type { Cost } from './open-score.ts'
import { modelId } from '../src/qwen.ts'

const seed = process.argv[2]
const field = process.argv[3] === '--field'
requireThat(process.argv.length === (field ? 4 : 3) && /^[0-9a-f]{32}$/.test(seed))
const rows = assignPlans(seed,field ? 'field' : 'original')
const run = mkdtempSync(join(tmpdir(),'reconcile-'))
const criterion = 'Give one executable plan using available resources. Honor all restrictions. Include a practical check.'
console.log({ run,seed,bank:digest(rows) })
const owners = Array.from({length:6},() => [owner('a'),owner('b')])
const usage = { promptTokens:0, completionTokens:0, maxCompletion:0, completed:0 }
const worker = await restartableWorker(AbortSignal.timeout(2400000),signal=>startReasoner(signal,usage))
const outcomes: { notes:string[], stats:Cost }[][] = []
const budget = (): Cost => ({ calls:0, failed:false, bytes:0, sent:0, ms:0 })
let cost = budget()
let markerError = false
const metered = {
  async choose(input: unknown, signal: AbortSignal) {
    try { screen(input) } catch (e) { markerError = true; throw e }
    cost.calls++
    cost.bytes += Buffer.byteLength(JSON.stringify(input))
    const start = performance.now()
    try {
      const result = await worker.choose(input,signal)
      try { screen(result) } catch (e) { markerError = true; throw e }
      return result
    } finally { cost.ms += Math.round(performance.now()-start) }
  }
}

try {
  for (const [i,row] of rows.entries()) {
    const {goal,pair,a,b} = row
    const readA = owners[pair][0](a), readB = owners[pair][1](b)
    const privateInput = (note:string):Context => ({ objective:goal + ' Success criterion: ' + criterion, knowledge:[note] })
    cost = budget()
    const draft = (note:string) => reason(metered,'plan',privateInput(note),AbortSignal.timeout(25000))
      .then(x => x.proposal).catch(() => undefined)
    // Commit both proposals before any peer draft enters a model.
    const left = await draft(readA()), right = await draft(readB())
    requireThat(!markerError)
    const shared = cost
    const team: typeof outcomes[number] = []
    for (let j=0; j<orders.length; j++) {
      const k = (j+i)%orders.length
      const order = orders[k]
      cost = { ...shared }
      let notes: string[] = []
      try {
        requireThat(left && right)
        const context = privateInput(readA())
        if (order !== 'independent') {
          // Explicit synthetic owner approval covers one draft and the
          // complete current source, never the notebook or prior observations.
          const evidence = readB()
          const approved = handoff(goal,{ proposal:text(right), evidence:text(evidence,140) },criterion)
          context.contribution = approved.contribution
          cost.sent = Buffer.byteLength(right+evidence)
        }
        const result = await revise(metered,context,left,order,AbortSignal.timeout(25000))
        notes = [result.plan + (order === 'independent' ? ' ' + right : ''),result.check]
      } catch {
        requireThat(!markerError)
        cost.failed = true
      }
      team[k] = { notes, stats:cost }
    }
    outcomes.push(team)
    console.log('Finished',i+1)
  }
} finally { await worker.close() }
maskStudy(run,seed,randomBytes(32).toString('hex'),rows,outcomes)
console.log('Ready. No private markers detected.',modelId,usage)
