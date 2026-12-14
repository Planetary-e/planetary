import { textDiscovery, scoreOnly } from '../src/text-discovery.ts'
import assert from 'node:assert/strict'
import { realpathSync } from 'node:fs'
import { blindBanks } from './text-corpus.mjs'
import { prepareCheckout, desktopRevision } from '../src/resonance-loader.mjs'
import { texts, verifyModel, offlineModel } from './local-model.mjs'
import { frozenHoldout } from './relevance-evaluation.mjs'

const [source, installed, cache, split] = process.argv.slice(2)
if (!cache || (split && split !== '--development') || process.argv.length > 6) {
  throw Error('Supply checkout, dependency checkout and model root, optionally --development')
}
const checkout = realpathSync(source), dependencies = realpathSync(installed), models = realpathSync(cache)
const { hooks } = prepareCheckout(checkout, dependencies, desktopRevision)
const model = await verifyModel(checkout, models)
await offlineModel(dependencies, models)
const core = await import('@resonance/core')
const relay = await import('@resonance/relay')
assert.equal(core.EMBEDDING_CONFIG.modelId, model.model)
const engine = new core.EmbeddingEngine()

function development() {
  const prior = frozenHoldout()
  return [
    { offers: [texts.venue, texts.near, texts.unrelated], needs: [
      { text: texts.venue, expected: [0] }, { text: texts.same, expected: [0] },
      { text: texts.negative, expected: [] }] },
    { offers: prior.offers.map(item => item.text), needs: prior.needs.map(({ text, expected }) => ({ text, expected })) }
  ]
}

function localIndex() {
  const store = new relay.LeasedIndexStore()
  const records = new Map()
  const epoch = 'pilot-static-v1'
  const hash = async (text, type) => core.hashEmbedding(
    await engine.embedForMatching(text, type), core.getSharedProjectionMatrix())
  return {
    async publishCapability(text, type) {
      const keys = core.generateLeasedIndexKeyMaterialV1()
      const fingerprint = await hash(text, type)
      const now = Date.now()
      const record = core.createLeasedIndexV1({
        itemType: type, groupId: 'public', fingerprintEpoch: epoch, fingerprint,
        originalCommitment: core.createOriginalCommitmentV1(Buffer.from(text), core.generateOriginalCommitmentKeyV1()),
        derivationId: 'text-evaluation', createdAt: now, expiresAt: now + 3600000
      }, keys)
      assert.equal(store.apply(core.serializeLeasedIndexOperationV1(record), now).status, 'accepted')
      records.set(record.publicationId, { record, keys })
      return record.publicationId
    },
    async retrieveCandidates(text) {
      const results = store.matching.search(await hash(text, 'need'), 'need', 10, undefined, 'public\n' + epoch)
      return results.filter(hit => hit.similarity >= 0.65 &&
        store.getActiveExactBytes(hit.publicationId, hit.generationId, Date.now()))
        .map(({ publicationId, similarity }) => ({ publicationId, similarity }))
        .sort((a, b) => b.similarity - a.similarity || a.publicationId.localeCompare(b.publicationId))
    },
    async withdrawCapability(id) {
      const { record, keys } = records.get(id)
      const now = Date.now()
      const op = core.createLeasedIndexWithdrawalV1(record, keys, now)
      assert.equal(store.apply(core.serializeLeasedIndexOperationV1(op), now).status, 'accepted')
      records.delete(id)
    }
  }
}

function summarize(rows) {
  const report = {}
  for (const arm of ['raw', 'first', 'score', 'text']) {
    let tp = 0, fp = 0, fn = 0, empty = 0, abstained = 0, solved = 0, skipped = 0
    for (const row of rows) {
      const selected = row[arm]
      const correct = selected.filter(id => row.expected.includes(id)).length
      tp += correct
      fp += selected.length - correct
      fn += row.expected.length - correct
      if (correct) solved++
      if (row.expected.length === 0) {
        empty++
        if (!selected.length) abstained++
      } else if (!selected.length) skipped++
    }
    const ratio = (x, y) => y ? +(x / y).toFixed(4) : null
    report[arm] = { tp, fp, fn, precision: ratio(tp, tp + fp), recall: ratio(tp, tp + fn),
      f1: ratio(2 * tp, 2 * tp + fp + fn), empty, abstained, solved, skipped }
  }
  return report
}

async function evaluate({ offers, needs }) {
  const index = localIndex()
  const ids = [], rows = []
  let hits
  const pair = textDiscovery({ ...index, async retrieveCandidates(text) {
    hits = await index.retrieveCandidates(text)
    return hits
  } }, (text, prefix) => engine.embed(text, prefix))
  const expires = Date.now() + 600000
  const permission = (text, purpose) => ({ text, approved: true, expires, purpose })
  try {
    for (const offer of offers) ids.push(await pair.owner.publish(permission(offer, 'publish-and-review')))
    const positions = results => results.map(({ publicationId }) => {
      const i = ids.indexOf(publicationId)
      assert(i >= 0)
      return i
    })
    for (const request of needs) {
      hits = undefined
      const result = await pair.requester.search(permission(request.text, 'search-and-review'))
      const raw = positions(hits)
      assert(new Set(raw).size === raw.length && raw.length <= 10)
      assert(result.length <= 1 && positions(result).every(i => raw.includes(i)))
      rows.push({ raw, best: hits[0]?.similarity ?? 0, first: raw.slice(0, 1), score: positions(scoreOnly(hits)),
        text: positions(result), expected: request.expected })
    }
    assert(Date.now() < expires, 'Inconclusive run. Local evidence expired.')
    for (const id of ids) await pair.owner.withdraw(id)
    assert.equal((await index.retrieveCandidates(needs[0].text)).length, 0)
    return rows
  } finally { pair.close() }
}

try {
  const prior = development()
  const banks = split ? [] : blindBanks(prior)
  await engine.initialize()
  const dev = []
  for (const [i, set] of prior.entries()) {
    const rows = await evaluate(set)
    const report = summarize(rows)
    assert(report.raw.tp === [2, 11][i] && report.raw.fp === [6, 92][i], 'Desktop baseline mismatch')
    if (!i) assert(report.text.tp === 2 && !report.text.fp, 'Venue control failed')
    dev.push(...rows)
  }
  console.log(JSON.stringify({ revision: desktopRevision, model, development: summarize(dev) }))
  const blind = []
  for (const bank of banks) {
    const rows = await evaluate(bank)
    console.log(JSON.stringify({ bank: bank.name, digest: bank.digest, requests: rows.length, report: summarize(rows) }))
    blind.push(...rows)
  }
  if (!split) {
    assert(blind.length === 300)
    const total = summarize(blind)
    const { text, first } = total
    const passed = text.precision >= 0.60 && text.recall >= 0.55 &&
      text.f1 > first.f1 && text.precision > first.precision
    // Exploratory control after the initial run. Same suggestion count,
    // descending first-hit score, expected correct count across cutoff ties.
    const budget = text.tp + text.fp
    const sorted = blind.filter(r => r.first.length).sort((a, b) => b.best - a.best)
    const cutoff = sorted[budget - 1]?.best ?? Infinity
    const above = sorted.filter(r => r.best > cutoff)
    const tied = sorted.filter(r => r.best === cutoff)
    const count = rows => rows.filter(r => r.expected.includes(r.first[0])).length
    const expectedCorrect = count(above) + (budget - above.length) * count(tied) / Math.max(1, tied.length)
    const equalBudget = { budget, cutoff, ties: tied.length, expectedCorrect, textCorrect: text.tp }
    console.log(JSON.stringify({ blind: blind.length, total, passed, equalBudget }))
    if (!passed) process.exitCode = 2
  }
} finally { await engine.dispose(); hooks.deregister() }
