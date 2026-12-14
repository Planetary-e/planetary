import assert from 'node:assert/strict'
import { fork } from 'node:child_process'
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { finished } from 'node:stream/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { comparison, evaluateHoldout, frozenHoldout, publish } from './relevance-evaluation.mjs'
import { desktopPair, textDesktopPair } from '../src/resonance.mjs'
import { packages, desktopRevision, prepareCheckout, within } from '../src/resonance-loader.mjs'

import { texts, verifyModel, offlineModel } from './local-model.mjs'

const opening = 'Repair café help'
const detail = 'Check hall occupancy and step-free entrances for a repair café. Local marker OCHRE57.'

function launch(config, role, relayUrl) {
  const directory = join(config.root, role)
  mkdirSync(directory, { mode: 0o700 })
  const child = fork(new URL('./desktop-host.mjs', import.meta.url),
    [role, config.checkout, config.dependencies, config.models], {
      execArgv: ['--experimental-transform-types', '--experimental-import-meta-resolve'],
      cwd: directory, silent: true,
      env: { HOME: directory, TMPDIR: directory, RESONANCE_PORT: '0',
        RESONANCE_DESKTOP_IPC: '1', RESONANCE_DATA_DIR: directory, RESONANCE_RELAY: relayUrl }
    })
  // A fork can exit without a 'close' notification when we disconnect IPC.
  // Wait for process exit and both output streams independently.
  const exited = new Promise(resolve => {
    child.once('exit', resolve)
    child.once('error', () => { if (!child.pid) resolve() })
  })
  const drained = Promise.allSettled([finished(child.stdout), finished(child.stderr)])
  let leaked = false
  let reason = 'startup'
  let diagnostic = ''
  // Scan entire decoded chunks and keep separate overlap for split markers.
  for (const stream of [child.stderr, child.stdout]) {
    let tail = ''
    stream.setEncoding('utf8')
    stream.on('data', chunk => {
      const buffer = tail + chunk
      if (config.markers.some(text => buffer.includes(text))) leaked = true
      tail = buffer.slice(-4096)
      if (stream === child.stdout) diagnostic = tail
      if (/ERR_[A-Z_]+/.test(buffer)) reason = buffer.match(/ERR_[A-Z_]+/)[0]
      if (buffer.includes('Matching model load failed')) reason = 'model load'
    })
  }
  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error(role + ' startup timeout')), 30000)
    const accept = port => {
      if (Number.isInteger(port) && port > 0 && port <= 65535) { clearTimeout(timer); resolve(port) }
    }
    child.on('message', value => { if (role === 'relay') accept(value?.port) })
    child.stdout.on('data', () => {
      if (role !== 'relay') accept(Number(diagnostic.match(/RESONANCE_READY:(\d+)\s/)?.[1]))
    })
    child.once('error', () => { clearTimeout(timer); reject(Error(role + ' could not launch')) })
    child.once('exit', () => { clearTimeout(timer); reject(Error(role + ' exited during ' + reason)) })
  })
  let stopping
  async function stop() {
    if (child.exitCode === null && !child.signalCode) {
      if (role === 'relay') {
        if (child.connected) child.disconnect()
      } else child.stdin.end()
    }
    const timer = setTimeout(() => child.kill('SIGKILL'), 12000)
    try { await exited } finally { clearTimeout(timer) }
    const streams = await drained
    assert(streams.every(s => s.status === 'fulfilled'), 'Incomplete child diagnostics')
    assert(!leaked, 'Synthetic text appeared in child diagnostics')
    assert(child.exitCode === 0, role + ' exited uncleanly during ' + reason)
  }
  return { ready, stop: () => stopping ??= stop() }
}

// Use a public lookup on the synthetic publication. Only the expiry control
// reuses its fingerprint. No desktop store or model stub is involved.
async function shortLease(core, node, relayUrl, publicationId) {
  const client = node.createRelayClient({ relayUrl })
  const now = Date.now()
  const lookup = core.createLeasedIndexLookupRequestV1({
    publicationId, createdAt: now, expiresAt: now + 10000
  }, core.generateSigningKeyPair())
  const bytes = await client.lookupLeasedIndex(lookup)
  assert(bytes && !bytes.includes(texts.venue), 'Expected only a public leased index')
  const original = core.parseLeasedIndexOperationV1(bytes)
  assert(core.verifyLeasedIndexV1(original) && original.publicationId === publicationId &&
    Buffer.from(original.fingerprint.value, 'base64').length === 64, 'Invalid signed 512-bit control')
  const createdAt = Date.now()
  const signed = core.createLeasedIndexV1({
    itemType: 'offer', groupId: 'public', fingerprintEpoch: original.fingerprint.epoch,
    fingerprint: Buffer.from(original.fingerprint.value, 'base64'), derivationId: 'expiry-control',
    originalCommitment: core.createOriginalCommitmentV1(Buffer.from(texts.venue), core.generateOriginalCommitmentKeyV1()),
    createdAt, expiresAt: createdAt + 12000
  }, core.generateLeasedIndexKeyMaterialV1())
  const ack = await client.submitLeasedIndexOperation(core.serializeLeasedIndexOperationV1(signed))
  assert(ack.status === 'ok', 'Short lease rejected')
  return signed
}

// Small live check for the same text-only policy used by the larger offline evaluation.
async function textCheck(config, core, ownerPort, requesterPort) {
  const { hooks } = prepareCheckout(config.checkout, config.dependencies, desktopRevision)
  const engine = new core.EmbeddingEngine()
  let pair
  try {
    await offlineModel(config.dependencies, config.models)
    await engine.initialize()
    let searches = 0
    pair = await textDesktopPair(ownerPort, requesterPort, (text, prefix, signal) => engine.embed(text, prefix, { signal }),
      () => { searches++ }, config.ranking)
    const permit = (text, purpose) => ({ approved: true, expires: Date.now() + 600000, purpose, text })
    const ids = []
    for (const offer of [texts.venue, texts.near, texts.unrelated]) {
      ids.push(await pair.owner.publish(permit(offer, 'publish-and-review')))
    }
    const search = text => pair.requester.search(permit(text, 'search-and-review'))
    for (const query of [texts.venue, texts.same]) {
      const result = await search(query)
      assert(result.length === 1 && result[0].publicationId === ids[0] && result[0].status === 'unverified')
    }
    assert(!(await search(texts.negative)).length)
    const ask = () => pair.requester.review(permit(opening, 'search-and-review'))
    const clarify = turn => turn.answer(permit(detail, 'clarify-locally'))
    const before = searches
    const turn = await ask()
    assert.equal(turn.status, 'clarify')
    const suggestion = await clarify(turn)
    assert(suggestion.status === 'unverified' && suggestion.publicationId === ids[0], 'Unexpected clarification result')
    assert.equal(searches, before + 1)
    const pending = await ask()
    pair.owner.revoke(ids[0])
    assert.equal((await clarify(pending)).status, 'abstained')
    assert.equal(searches, before + 2)
    assert(!(await search(texts.same)).length)
    for (const id of ids) await pair.owner.withdraw(id)
    return { relevancePassed: true, textOnly: true, correct: 2, empty: 1, revocation: true, localFollowUp: true, ranking: config.ranking, extraSearches: 0 }
  } finally {
    pair?.close()
    await engine.dispose()
    hooks.deregister()
  }
}

async function measure(config, core, node, children) {
  const start = (role, url) => {
    config.signal.throwIfAborted()
    const child = launch(config, role, url)
    children.push(child)
    return child
  }
  const relay = start('relay')
  const relayUrl = 'ws://127.0.0.1:' + await relay.ready + '/'
  const ownerPort = await start('owner', relayUrl).ready
  const requesterPort = await start('requester', relayUrl).ready
  if (config.textOnly) return textCheck(config, core, ownerPort, requesterPort)
  let observation
  const { owner, requester, probe } = await desktopPair(ownerPort, requesterPort, hits => { observation = hits })
  async function compare(text, need) {
    observation = undefined
    const filtered = await requester.discoverCollaborators(text, need)
    const raw = observation
    assert(raw && filtered.every(hit => raw.some(candidate => candidate.publicationId === hit.publicationId &&
      candidate.similarity === hit.similarity)), 'A comparison requires the same successful retrieval')
    return { raw, filtered }
  }
  const labels = new Map()
  for (const [label, skills, excludes] of [
    ['venue', ['capacity', 'access'], []],
    ['near', ['facilitation'], ['capacity', 'access']],
    ['unrelated', ['film-restoration', 'scanning'], []]
  ]) {
    const id = await publish(owner, { text: texts[label], skills, excludes, modes: ['remote'], available: true })
    labels.set(id, label)
  }
  labels.set(await owner.publishCapability(texts.same, 'need'), 'same')
  assert(labels.size === 4)
  function labeled(results) {
    return results.map(({ publicationId, similarity }, i) => {
      const label = labels.get(publicationId)
      assert(label && label !== 'same', 'Unexpected publication in result')
      return { label, rank: i + 1, similarity }
    })
  }
  const search = async query => labeled(await probe(texts[query]))
  const rows = [], controls = []
  for (const query of ['venue', 'same', 'negative']) {
    const requires = query === 'negative' ? ['plankton-identification'] : ['capacity', 'access']
    const { raw, filtered } = await compare(texts[query], { requires, mode: 'either' })
    controls.push(labeled(raw))
    rows.push({ raw: labeled(raw).map(hit => hit.label), filtered: labeled(filtered).map(hit => hit.label),
      expected: query === 'negative' ? [] : ['venue'] })
  }
  const [exact, paraphrase, negative] = controls
  const baseline = comparison(rows)
  baseline.passed = !baseline.filtered.fp && !baseline.filtered.fn
  const has = (hits, label) => hits.some(hit => hit.label === label)
  assert(has(exact, 'venue'), 'Positive transport control missed')
  const venue = [...labels.keys()].find(id => labels.get(id) === 'venue')
  assert(await requester.hasEmptyInventory(), 'Requester inventory changed after discovery')
  const short = await shortLease(core, node, relayUrl, venue)
  labels.set(short.publicationId, 'temporary')
  const active = await search('venue')
  assert(Date.now() < short.expiresAt, 'Timing inconclusive. The live query exceeded the lease.')
  assert(has(active, 'temporary') && has(active, 'venue'), 'Missing live expiry control')
  await wait(Math.max(0, short.expiresAt - Date.now() + 150), undefined, { signal: config.signal })
  const expired = await search('venue')
  assert(!has(expired, 'temporary') && has(expired, 'venue'), 'Expiry control failed')
  await owner.withdrawCapability(venue)
  const withdrawn = await search('venue')
  assert(!has(withdrawn, 'venue') && !has(withdrawn, 'temporary'), 'Stale publication after withdrawal')
  for (const [id, label] of labels) {
    if (['near', 'unrelated', 'same'].includes(label)) await owner.withdrawCapability(id)
  }
  assert((await search('venue')).length === 0, 'Expected a successful empty search')
  // Publications and withdrawals share a ten-operation window on loopback.
  // Leave the relay defaults intact, including for the larger holdout.
  const nextWindow = () => wait(61000, undefined, { signal: config.signal })
  await nextWindow()
  const holdout = await evaluateHoldout(config.dataset, owner, compare, nextWindow)
  assert((await search('venue')).length === 0 && await requester.hasEmptyInventory())
  await relay.stop()
  await assert.rejects(() => compare(texts.venue, { requires: ['capacity'], mode: 'either' }),
    /search HTTP 503|incomplete route/)
  const topTie = paraphrase.length > 1 && paraphrase[0].similarity === paraphrase[1].similarity
  return { isolation: true, exact, paraphrase, negative, topTie,
    baseline, holdout, relevancePassed: baseline.passed && holdout.passed,
    expiry: 'package-issued short lease', withdrawn, emptySearch: true, outageDetected: true }
}

async function main() {
  const [source, installed = source, cache, option] = process.argv.slice(2)
  assert(!option || option === '--text' || option === '--ranked')
  const textOnly = !!option
  const ranking = option === '--ranked' ? 'constraints' : 'baseline'
  if (!cache) throw Error('Usage: npm run semantic -- <checkout> <dependency-checkout> <model-root>')
  const checkout = realpathSync(source), dependencies = realpathSync(installed), models = realpathSync(cache)
  const { core, node, revision } = await packages(checkout, dependencies, desktopRevision)
  assert(core.BOOTSTRAP_RELAYS.length === 0, 'External bootstrap disabled for this experiment')
  const model = await verifyModel(checkout, models)
  assert(core.EMBEDDING_CONFIG.modelId === model.model, 'Desktop and verified model differ')
  const temp = realpathSync(tmpdir())
  assert(![checkout, dependencies, fileURLToPath(new URL('../', import.meta.url))].some(dir => within(dir, temp)))
  const dataset = textOnly ? { offers: [], needs: [] } : frozenHoldout()
  const markers = Object.values(texts).concat(opening, 'OCHRE57', [...dataset.offers, ...dataset.needs].map(item => item.text))
  const root = mkdtempSync(join(temp, 'planetary-semantic-'))
  const children = []
  const controller = new AbortController()
  const stop = () => Promise.allSettled(children.map(child => child.stop()))
  const interrupt = () => { controller.abort(); void stop() }
  process.on('SIGINT', interrupt)
  process.on('SIGTERM', interrupt)
  let result, failure
  try {
    result = await measure({ root, checkout, dependencies, models, dataset, markers, textOnly, ranking, signal: controller.signal }, core, node, children)
  } catch (error) {
    failure = error
  } finally {
    const cleanup = await stop()
    rmSync(root, { recursive: true, force: true })
    process.off('SIGINT', interrupt)
    process.off('SIGTERM', interrupt)
    if (controller.signal.aborted) throw Error('Interrupted')
    if (failure) throw failure
    const rejected = cleanup.find(outcome => outcome.status === 'rejected')
    if (rejected) throw rejected.reason
  }
  console.log(JSON.stringify({ revision, model, ...result }))
  if (!result.relevancePassed) process.exitCode = 2
}

main().catch(error => {
  console.error('Desktop discovery check failed:', error.message)
  process.exitCode = 1
})
