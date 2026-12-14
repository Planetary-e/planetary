import assert from 'node:assert/strict'
import { realpathSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { beforeSearch, shortOpening } from '../src/before-search.ts'
import { textDiscovery } from '../src/text-discovery.ts'
import { beforeModel } from './before-model.mjs'
import { beforeBanks } from './before-corpus.mjs'
import { reasonBanks } from './reason-corpus.mjs'
import { summarize, qualifies } from './before-report.mjs'
import { localIndex } from './offline-index.mjs'
import { prepareCheckout, desktopRevision } from '../src/resonance-loader.mjs'
import { texts, verifyModel, offlineModel } from './local-model.mjs'

const [source, installed, cache, ...flags] = process.argv.slice(2)
const pilot = flags.includes('--pilot'), demo = flags.includes('--try')
const short = flags.includes('--short')
const ranked = flags.includes('--ranked')
assert(!ranked || (demo && short), 'Use --ranked only with --try --short')
const options = flags.filter(f => !['--ranked', '--pilot', '--try', '--short'].includes(f))
assert(!short || (demo && !options.length), 'Use --short only with --try and without a model installation')
assert(cache && !(pilot && demo) && options.length <= 1 && !options[0]?.startsWith('-'),
  'Supply checkout, dependencies, Nomic root, optional MLX installation and --pilot or --try')
const mlx = options[0] && realpathSync(options[0])
const banks = demo ? [] : pilot ? reasonBanks().map(b => ({ ...b,
  needs: b.needs.filter((_, i) => i % 30 === 0) })) : beforeBanks()
if (!demo) assert(banks.length === 3 && banks.every(b => b.needs.length === (pilot ? 10 : 320)))
const checkout = realpathSync(source), dependencies = realpathSync(installed), models = realpathSync(cache)
const { hooks } = prepareCheckout(checkout, dependencies, desktopRevision)
const model = await verifyModel(checkout, models)
await offlineModel(dependencies, models)
const core = await import('@resonance/core')
const relay = await import('@resonance/relay')
assert.equal(core.EMBEDDING_CONFIG.modelId, model.model)
const engine = new core.EmbeddingEngine()
const encode = (text, prefix, signal) => engine.embed(text, prefix, { signal })
const stop = new AbortController()
const { signal } = stop
const interrupt = () => stop.abort()
const permit = (text, purpose) => ({ approved: true, expires: Date.now() + 1800000, purpose, text })
const plan = text => permit(text, 'plan-locally')
const answer = text => permit(text, 'draft-locally')
const search = text => permit(text, 'search-and-review')

// Only distinct openings enter this phase. The worker has no access to the
// bank, answer key, replies, controls, search callback or candidate identities.
async function classify(worker, openings, name) {
  const decisions = []
  let code
  const local = beforeSearch({ async choose(input, active) {
    code = await worker.choose(input, active)
    return code
  } }, async () => { throw Error('No search during classification') })
  for (const opening of openings) {
    signal.throwIfAborted()
    const started = performance.now()
    code = undefined
    try {
      const turn = await local.begin(plan(opening), signal)
      decisions.push({ code, asked: turn.status === 'clarify', ms: performance.now() - started })
      turn.cancel()
    } catch {
      signal.throwIfAborted()
      decisions.push({ failed: true, asked: false, ms: performance.now() - started })
    }
    if (decisions.length % 90 === 0) console.error(name, decisions.length)
  }
  return decisions
}

// Run both possible approved wordings once per synthetic row. Counterfactual
// reuse is valid because the context-specific questions have the same scripted
// free-form answer and the model has no authority to alter the wording.
async function controls({ name, offers, needs }) {
  const index = localIndex(core, relay, engine)
  let permitted, hits, cache, calls
  const pair = textDiscovery({ ...index, async retrieveCandidates(text) {
    assert(text === permitted && ++calls === 1, 'Unexpected search')
    if (!cache.has(text)) cache.set(text, await index.retrieveCandidates(text))
    hits = cache.get(text)
    return hits
  } }, encode)
  const ids = [], rows = []
  const deadline = Date.now() + 1800000
  try {
    for (const offer of offers) ids.push(await pair.owner.publish(permit(offer, 'publish-and-review'), signal))
    const fixed = code => beforeSearch({ choose: async () => code }, pair.requester.reviewOnce)
    const policies = { opening: fixed('S'), always: fixed('A') }
    for (const request of needs) {
      signal.throwIfAborted()
      cache = new Map()
      permitted = request.text
      calls = 0
      function score(result, asked) {
        assert(calls === 1 && (result.status === 'abstained' || result.status === 'unverified'))
        const id = result.status === 'abstained' ? null : ids.indexOf(result.publicationId)
        assert(id === null || (id >= 0 && hits.some(h => h.publicationId === ids[id])))
        return { id, asked, retrieved: hits.some(h => request.expected.includes(ids.indexOf(h.publicationId))) }
      }
      const initial = await pair.requester.review(search(request.text), signal)
      const asked = initial.status === 'clarify'
      const baseline = score(asked ? await initial.answer(permit(request.reply, 'clarify-locally')) : initial, asked)
      const row = { baseline, expected: request.expected, group: name + needs.findIndex(n => n.text === request.text) }
      for (const arm of ['opening', 'always']) {
        const ask = arm === 'always'
        permitted = ask ? request.text + ' ' + request.reply : request.text
        calls = 0
        const turn = await policies[arm].begin(plan(request.text), signal)
        assert((turn.status === 'clarify') === ask)
        const preview = ask ? turn.answer({ ...answer(request.reply), review: turn.review }) : turn
        if (preview.status === 'abstained') {
          assert(!calls)
          row[arm] = { asked: ask, id: null, retrieved: false }
        } else {
          assert(preview.status === 'preview' && preview.proposed === permitted && calls === 0)
          row[arm] = score(await preview.approve({ ...search(permitted), review: preview.review }), ask)
        }
      }
      row.short = shortOpening(request.text) ? row.always : row.opening
      rows.push(row)
    }
    assert(Date.now() < deadline)
    for (const id of ids) await pair.owner.withdraw(id)
    return rows
  } finally { pair.close() }
}

function combine(rows, decisions, name) {
  const groups = Map.groupBy(rows, r => r.group)
  assert(groups.size === decisions.length)
  let i = 0
  for (const group of groups.values()) {
    const decision = decisions[i++]
    for (const row of group) {
      const result = decision.failed ? { id: null, retrieved: false } : decision.asked ? row.always : row.opening
      row[name] = { ...result, ...decision }
    }
  }
}

async function trial(worker) {
  const pair = textDiscovery(localIndex(core, relay, engine), encode,
    Date.now, undefined, ranked ? 'constraints' : 'baseline')
  const local = beforeSearch(worker, pair.requester.reviewOnce)
  const io = createInterface({ input: process.stdin, output: process.stdout, historySize: 0 })
  const read = prompt => io.question(prompt, { signal: AbortSignal.any([signal, AbortSignal.timeout(120000)]) })
  try {
    const ids = []
    for (const offer of [texts.venue, texts.near, texts.unrelated]) {
      ids.push(await pair.owner.publish(permit(offer, 'publish-and-review'), signal))
    }
    console.log('Invented requests only. Terminal history may persist. Enter permits local planning. Blank cancels.')
    console.log('Offers include venue checks, event facilitation and film restoration.')
    const opening = await read('What do you need? ')
    if (!opening.trim()) return
    let step = await local.begin(plan(opening), signal)
    if (step.status === 'clarify') {
      console.log('Optional local detail. You can edit or cancel before searching.')
      const detail = await read(step.question + ' ')
      if (!detail.trim()) return
      step = step.answer({ ...answer(detail), review: step.review })
    }
    while (step.status === 'preview') {
      console.log('Review the exact wording for one search of the local test index. No contact.')
      console.log(JSON.stringify(step.proposed))
      const action = await read('Type SEARCH to approve, EDIT to replace, or Enter to cancel. ')
      if (action === 'SEARCH') {
        step = await step.approve({ ...search(step.proposed), review: step.review })
      } else if (action === 'EDIT') {
        const updated = await read('Replacement search wording? ')
        if (!updated.trim()) return
        step = step.edit(updated)
      } else return
    }
    const names = ['venue checks', 'event facilitation', 'film restoration']
    console.log(step.status === 'unverified' ? 'Unverified suggestion for ' + names[ids.indexOf(step.publicationId)]
      : 'No confident suggestion.')
  } catch (error) {
    if (error.name === 'AbortError' || signal.aborted) console.log('Canceled.')
    else throw error
  } finally { local.cancel(); io.close(); pair.close() }
}

async function run() {
  const start = performance.now()
  await engine.initialize()
  if (short) {
    console.log('Using the ten-word rule. Only the approved search uses Nomic.')
    return trial({ async choose({ request }) { return shortOpening(request) ? 'A' : 'S' } })
  }
  const names = ['baseline', 'opening', 'always', 'short']
  // Run the two classification passes under the same conditions. The
  // offline index and encoder finish their work before either worker starts.
  const all = [], unavailable = []
  for (const bank of banks) {
    all.push(await controls(bank))
    console.error('controls', bank.name, bank.needs.length)
  }
  for (const name of (mlx ? (demo ? ['elephant'] : ['apple', 'elephant']) : ['apple'])) {
    let worker
    try { worker = await beforeModel(name, mlx, signal) }
    catch {
      signal.throwIfAborted()
      if (demo) throw Error('Local model unavailable')
      unavailable.push(name)
      continue
    }
    try {
      if (demo) return await trial(worker)
      names.push(name)
      for (const [i, bank] of banks.entries()) {
        const openings = [...new Set(bank.needs.map(r => r.text))]
        const decisions = await classify(worker, openings, name + bank.name)
        const rows = all[i]
        combine(rows, decisions, name)
        console.log(JSON.stringify({ bank: bank.name, name, report: summarize(rows, names) }))
      }
    } finally { await worker.close() }
  }
  const total = summarize(all.flat(), names)
  const passed = Object.fromEntries(names.slice(4).map(n => [n, qualifies(total, total[n])]))
  console.log(JSON.stringify({ pilot, unavailable, revision: desktopRevision, model, total, passed,
    seconds: Math.round((performance.now() - start) / 1000) }))
  if (unavailable.length) process.exitCode = 1
  else if (!pilot && !Object.values(passed).some(Boolean)) process.exitCode = 2
}

process.on('SIGINT', interrupt)
process.on('SIGTERM', interrupt)
try { await run() }
finally {
  interrupt()
  await engine.dispose()
  hooks.deregister()
  process.off('SIGINT', interrupt)
  process.off('SIGTERM', interrupt)
}
