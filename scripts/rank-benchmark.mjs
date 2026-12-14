import assert from 'node:assert/strict'
import { realpathSync } from 'node:fs'
import { beforeSearch, shortOpening } from '../src/before-search.ts'
import { textDiscovery } from '../src/text-discovery.ts'
import { beforeBanks } from './before-corpus.mjs'
import { report, improves } from './rank-report.mjs'
import { localIndex } from './offline-index.mjs'
import { prepareCheckout, desktopRevision } from '../src/resonance-loader.mjs'
import { verifyModel, offlineModel } from './local-model.mjs'

const [source, installed, cache, ...flags] = process.argv.slice(2)
const development = flags.includes('--development')
assert(cache && flags.length === Number(development), 'Supply checkout, dependencies, Nomic root and optional --development')
const banks = development ? beforeBanks() : (await import('./rank-corpus.mjs')).rankBanks()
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

const names = ['baseline', 'ranked', 'short', 'shortRanked', 'always', 'alwaysRanked']

// Synthetic-only replay. Neither reviewer receives judgments or the other
// reviewer's decisions. Signed publications, query hits and embeddings are
// shared for identical text within a trial. Never cache across participants.
async function evaluate({ name, offers, needs }) {
  const index = localIndex(core, relay, engine)
  const ids = [], rows = []
  const vectors = new Map(), lookups = new Map()
  function clear() {
    for (const vector of vectors.values()) vector.fill(0)
    vectors.clear()
    lookups.clear()
  }
  async function local(text, prefix, active) {
    const key = prefix + ' ' + text
    if (!vectors.has(key)) vectors.set(key, await encode(text, prefix, active))
    return vectors.get(key).slice()
  }
  let permitted, calls, hits, order, cosine, published
  async function retrieveCandidates(text) {
    assert(text === permitted && ++calls === 1, 'Unexpected search')
    if (!lookups.has(text)) lookups.set(text, await index.retrieveCandidates(text))
    hits = lookups.get(text)
    return hits.map(h => ({ ...h }))
  }
  function observe(ids, original = ids) { order = ids; cosine = original }
  const first = textDiscovery({ ...index, retrieveCandidates }, local, Date.now, observe)
  const second = textDiscovery({ retrieveCandidates, async publishCapability(text, type) {
    assert(text === published.text && type === 'offer')
    return published.id
  }, async withdrawCapability() { assert.fail('Only the first reviewer holds the signed publication') }
  }, local, Date.now, observe, 'constraints')
  const deadline = Date.now() + 1800000
  try {
    for (const text of offers) {
      const approve = () => permit(text, 'publish-and-review')
      const id = await first.owner.publish(approve(), signal)
      published = { text, id }
      assert.equal(await second.owner.publish(approve(), signal), id)
      ids.push(id)
      clear()
    }
    published = undefined
    const groups = new Map()
    for (const { text, reply, expected } of needs) {
      signal.throwIfAborted()
      if (!groups.has(text)) groups.set(text, name + groups.size)
      const row = { group: groups.get(text), expected }
      for (const [i, pair] of [first, second].entries()) {
        function start(approved) {
          permitted = approved
          calls = 0
          hits = []
          order = cosine = []
        }
        function score(result, asked) {
          assert(calls === 1 && ['abstained', 'unverified'].includes(result.status))
          const id = result.status === 'abstained' ? null : ids.indexOf(result.publicationId)
          assert(id === null || (id >= 0 && order[0] === ids[id] && hits.some(h => h.publicationId === ids[id])))
          const relevant = publicationId => expected.includes(ids.indexOf(publicationId))
          return { id, asked, retrieved: hits.some(h => relevant(h.publicationId)), rank: order.findIndex(relevant) + 1,
            cosineFirst: relevant(cosine[0]) }
        }
        start(text)
        const turn = await pair.requester.review(search(text), signal)
        const asked = turn.status === 'clarify'
        if (asked) order = cosine = []
        row[i ? 'ranked' : 'baseline'] = score(asked ? await turn.answer(permit(reply, 'clarify-locally')) : turn, asked)
        async function preview(ask) {
          start(ask ? text + ' ' + reply : text)
          const local = beforeSearch({ choose: async () => ask ? 'A' : 'S' }, pair.requester.reviewOnce)
          const step = await local.begin(plan(text), signal)
          const draft = ask ? step.answer({ ...answer(reply), review: step.review }) : step
          assert(!calls)
          if (draft.status === 'abstained') return { id: null, asked: ask, retrieved: false, rank: 0 }
          assert(draft.status === 'preview' && draft.proposed === permitted)
          return score(await draft.approve({ ...search(permitted), review: draft.review }), ask)
        }
        const full = await preview(true)
        row[i ? 'alwaysRanked' : 'always'] = full
        row[i ? 'shortRanked' : 'short'] = shortOpening(text) ? full : await preview(false)
      }
      for (let i = 0; i < names.length; i += 2) {
        const a = row[names[i]], b = row[names[i + 1]]
        assert(a.asked === b.asked && a.retrieved === b.retrieved)
      }
      rows.push(row)
      clear()
    }
    assert(Date.now() < deadline)
    for (const id of ids) {
      second.owner.revoke(id)
      await first.owner.withdraw(id)
    }
    return rows
  } finally { clear(); first.close(); second.close() }
}

process.on('SIGINT', interrupt)
process.on('SIGTERM', interrupt)
try {
  const start = performance.now()
  await engine.initialize()
  const all = []
  for (const bank of banks) {
    const rows = await evaluate(bank)
    console.log(JSON.stringify({ bank: bank.name, report: report(rows, names) }))
    all.push(...rows)
  }
  const total = report(all, names)
  const passed = improves(total.baseline, total.ranked)
  console.log(JSON.stringify({ development, revision: desktopRevision, model, total, passed,
    seconds: Math.round((performance.now() - start) / 1000) }))
  if (!passed) process.exitCode = 2
} finally {
  interrupt()
  await engine.dispose()
  hooks.deregister()
  process.off('SIGINT', interrupt)
  process.off('SIGTERM', interrupt)
}
