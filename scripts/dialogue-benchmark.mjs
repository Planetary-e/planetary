import assert from 'node:assert/strict'
import { realpathSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { localIndex } from './offline-index.mjs'
import { prepareCheckout, desktopRevision } from '../src/resonance-loader.mjs'
import { texts, verifyModel, offlineModel } from './local-model.mjs'
import { textDiscovery } from '../src/text-discovery.ts'
import { dialogueBanks } from './dialogue-corpus.mjs'

const [source, installed, cache, option, ranked] = process.argv.slice(2)
if (!cache || (option && option !== '--try') || (ranked && ranked !== '--ranked') || process.argv.length > 7) {
  throw Error('Supply checkout, dependency checkout and model root, optionally --try [--ranked]')
}
const checkout = realpathSync(source), dependencies = realpathSync(installed), models = realpathSync(cache)
const { hooks } = prepareCheckout(checkout, dependencies, desktopRevision)
const model = await verifyModel(checkout, models)
await offlineModel(dependencies, models)
const core = await import('@resonance/core')
const relay = await import('@resonance/relay')
assert.equal(core.EMBEDDING_CONFIG.modelId, model.model)
const engine = new core.EmbeddingEngine()
const encode = (text, prefix, signal) => engine.embed(text, prefix, { signal })
const permit = (text, purpose) => ({ approved: true, expires: Date.now() + 600000, purpose, text })

// Only the scorer receives the judgments. The two evaluation arms reuse the
// identical ordered candidates. No retrieval is allowed once a prompt opens.
async function evaluate({ offers, needs }) {
  const index = localIndex(core, relay, engine)
  let original, hits, calls = 0
  const pair = textDiscovery({ ...index, async retrieveCandidates(text) {
    assert(text === original && ++calls <= 2, 'Unexpected retrieval')
    hits ??= await index.retrieveCandidates(text)
    return hits
  } }, encode)
  const ids = [], rows = []
  const deadline = Date.now() + 600000
  try {
    for (const offer of offers) ids.push(await pair.owner.publish(permit(offer, 'publish-and-review')))
    const position = result => {
      if (!result || result.status === 'abstained') return null
      assert(result.status === 'unverified' && hits.some(h => h.publicationId === result.publicationId))
      const id = ids.indexOf(result.publicationId)
      assert(id >= 0)
      return id
    }
    for (const request of needs) {
      original = request.text
      hits = undefined
      calls = 0
      const [old] = await pair.requester.search(permit(original, 'search-and-review'))
      const decision = await pair.requester.review(permit(original, 'search-and-review'))
      assert(calls === 2)
      const asked = decision.status === 'clarify'
      const final = asked ? await decision.answer(permit(request.reply, 'clarify-locally')) : decision
      assert(calls === 2)
      const expected = request.expected
      rows.push({ baseline: position(old), skipped: asked ? null : position(decision), clarified: position(final),
        asked, expected, group: needs.findIndex(n => n.text === original),
        retrievable: hits.some(h => expected.includes(ids.indexOf(h.publicationId))) })
    }
    assert(Date.now() < deadline, 'Evidence expired during measurement')
    for (const id of ids) await pair.owner.withdraw(id)
    return rows
  } finally { pair.close() }
}

const correct = (row, arm) => row.expected.length ? row.expected.includes(row[arm]) : row[arm] === null
const count = (rows, condition) => rows.filter(condition).length
const rate = (n, d) => d ? +(n / d).toFixed(4) : null

function summarize(rows) {
  const groups = Map.groupBy(rows, r => r.group)
  const pairs = [...groups.values()].filter(g => g.length === 2)
  const empty = count(rows, r => !r.expected.length)
  const positives = rows.reduce((sum, r) => sum + r.expected.length, 0)
  const asked = rows.filter(r => r.asked)
  const result = {
    requests: rows.length, positives, empty, pairs: pairs.length,
    absentFromRetrieval: count(rows, r => r.expected.length && !r.retrievable),
    newlyAbstainedCorrectly: count(rows, r => !r.expected.length && r.baseline !== null && r.clarified === null),
    lostCorrectAbstentions: count(rows, r => !r.expected.length && r.baseline === null && r.clarified !== null),
    responsesYieldingSuggestions: count(asked, r => r.clarified !== null),
    responsesRecoveringMatches: count(asked, r => r.expected.includes(r.clarified)),
    responsesLosingCorrectAbstentions: count(asked, r => !r.expected.length && r.clarified !== null),
    prompts: asked.length, changedVsBaseline: count(asked, r => r.baseline !== r.clarified),
    correctedVsBaseline: count(asked, r => !correct(r, 'baseline') && correct(r, 'clarified')),
    harmedVsBaseline: count(asked, r => correct(r, 'baseline') && !correct(r, 'clarified'))
  }
  for (const arm of ['baseline', 'skipped', 'clarified']) {
    const tp = count(rows, r => r.expected.includes(r[arm]))
    const fp = count(rows, r => r[arm] !== null) - tp
    const fn = positives - tp
    result[arm] = {
      tp, fp, fn, precision: rate(tp, tp + fp), recall: rate(tp, positives), f1: rate(2 * tp, 2 * tp + fp + fn),
      correctAbstentions: count(rows, r => !r.expected.length && r[arm] === null),
      missedRequests: count(rows, r => r.expected.length && r[arm] === null),
      resolvedPairs: count(pairs, pair => pair.every(r => correct(r, arm)))
    }
  }
  return result
}

async function trial() {
  const pair = textDiscovery(localIndex(core, relay, engine), encode,
    Date.now, undefined, ranked ? 'constraints' : 'baseline')
  const input = createInterface({ input: process.stdin, output: process.stdout, historySize: 0 })
  try {
    console.log('Offline rehearsal with fictional offers for venue checks, event facilitation and film restoration.')
    console.log('Invented details only. Your terminal may retain input. Enter approves local processing. Leave blank to stop.')
    const initial = await input.question('What would you like help with? ')
    if (!initial.trim()) return
    const ids = []
    for (const offer of [texts.venue, texts.near, texts.unrelated]) {
      ids.push(await pair.owner.publish(permit(offer, 'publish-and-review')))
    }
    let result = await pair.requester.review(permit(initial, 'search-and-review'))
    if (result.status === 'clarify') {
      console.log('Optional local follow-up. No new search. Leave blank to skip.')
      const answer = await input.question(result.question + ' ', { signal: AbortSignal.timeout(120000) })
        .catch(error => {
          if (error.name === 'AbortError') return ''
          throw error
        })
      result = answer.trim() ? await result.answer(permit(answer, 'clarify-locally')) : result.skip()
    }
    const names = ['venue checks', 'event facilitation', 'film restoration']
    console.log(result.status === 'unverified'
      ? 'Unverified suggestion for review — ' + names[ids.indexOf(result.publicationId)]
      : 'No confident suggestion. Nobody was contacted.')
  } finally {
    input.close()
    pair.close()
  }
}

try {
  const banks = option ? [] : dialogueBanks()
  if (!option) assert(banks.length === 3 && banks.every(b => b.needs.length === 200))
  await engine.initialize()
  if (option) await trial()
  else {
    console.log(JSON.stringify({ revision: desktopRevision, model }))
    const all = []
    for (const bank of banks) {
      const rows = await evaluate(bank)
      console.log(JSON.stringify({ bank: bank.name, digest: bank.digest, report: summarize(rows) }))
      all.push(...rows.map(r => ({ ...r, group: bank.name + r.group })))
    }
    assert(all.length === 600)
    const total = summarize(all)
    const { baseline, skipped, clarified } = total
    const passed = clarified.precision > baseline.precision &&
      clarified.correctAbstentions > baseline.correctAbstentions && clarified.tp >= 0.8 * baseline.tp &&
      clarified.resolvedPairs > baseline.resolvedPairs && clarified.tp > skipped.tp
    console.log(JSON.stringify({ total, passed }))
    if (!passed) process.exitCode = 2
  }
} finally { await engine.dispose(); hooks.deregister() }
