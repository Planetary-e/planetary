// Synthetic paired rehearsal only. One trusted local supervisor provisions
// both enrollments. The fixture runs actual isolated stores and a pinned
// loopback relay, including its wrong-offer check before invitation acceptance.
// The launcher must obtain both opt-ins before calling and authorize each send.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { isDeepStrictEqual } from 'node:util'
import { deliver, load, trial } from '../../tests/resonance-fixture.mjs'
import { prepareDemo, loadIdentity } from '../identity.ts'
import { requireThat } from '../policy.ts'
import { contact, control, policy } from '../resonance-handoff.mjs'

const protocol = 'planetary.objective'
let running = false

function enroll(root) {
  const prior = process.env.PLANETARY_RUNTIME
  try {
    process.env.PLANETARY_RUNTIME = root
    prepareDemo()
    return [loadIdentity('a'), loadIdentity('b')]
  } finally {
    if (prior === undefined) delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME = prior
  }
}

async function session(a, b, id, core, identities, run, stop) {
  stop?.throwIfAborted()
  const start = Date.now()
  const until = start + 600_000
  const controller = new AbortController()
  const { signal } = controller
  let pending, binding
  function close() { controller.abort() }
  stop?.addEventListener('abort', close, { once: true })
  function live() {
    const now = Date.now()
    requireThat(!signal.aborted && start <= now && now < until)
  }
  async function authenticate() {
    live()
    live()
    const [x, y] = [a, b].map((node, i) => {
      node.manager.setApplicationPolicy(id, policy(control))
      return contact(core, () => node.manager, id, identities[i], until, protocol)
    })
    const deadline = Math.min(x.until, y.until)
    const nonce = await deliver(a, b, id, control, x.challenge, deadline)
    const proof = await y.answer(nonce)
    live()
    live()
    const reply = await deliver(b, a, id, control, { challenge: y.challenge, proof }, deadline)
    x.verify(reply.proof)
    const answer = await x.answer(reply.challenge)
    live()
    live()
    y.verify(await deliver(a, b, id, control, answer, deadline))
    for (const node of [a, b]) node.manager.setApplicationPolicy(id, policy(protocol))
    binding = { deadline, count: 0, reset: performance.now() + 61_000, check() { live(); x.check(); y.check() } }
    binding.check()
  }
  async function transmit(from, copy, expires) {
    // Both clients share a loopback address. Setup uses four relay writes
    // and authentication uses three of ten. Pace at most three handoffs
    // per proof, then renew after the quota window without extending consent.
    if (binding.count === 3 || binding.deadline - Date.now() < 5000) {
      const ms = binding.reset - performance.now()
      requireThat(Date.now() + Math.max(0, ms) < expires)
      if (ms > 0) await wait(ms, undefined, { signal })
      await authenticate()
    }
    binding.count++
    binding.check()
    const [source, target] = from === 'owner' ? [a, b] : [b, a]
    const deadline = Math.min(binding.deadline, expires)
    requireThat(Date.now() < deadline)
    const received = await deliver(source, target, id, protocol, copy, deadline)
    binding.check()
    requireThat(Date.now() < deadline && isDeepStrictEqual(received, copy) && !a.history().length && !b.history().length)
    return received
  }
  async function send(from, data, expires = until) {
    live()
    requireThat(Number.isSafeInteger(expires) && expires <= until && Date.now() < expires)
    requireThat(!pending && (from === 'owner' || from === 'peer'))
    requireThat(data && Object.getPrototypeOf(data) === Object.prototype)
    const text = JSON.stringify(data)
    requireThat(Buffer.byteLength(text) <= 8192)
    const copy = JSON.parse(text)
    requireThat(isDeepStrictEqual(copy, data))
    pending = transmit(from, copy, expires)
    try { return await pending }
    catch {
      close()
      throw Error('Delivery uncertain. The synthetic channel is closed.')
    } finally { pending = undefined }
  }
  try {
    await authenticate()
    return await run(Object.freeze({ until, send, close }))
  } finally {
    stop?.removeEventListener('abort', close)
    close()
    await pending?.catch(() => {})
    // The supervisor discards both stores and the relay together. Disable
    // both endpoints locally without flushing or spending a relay write.
    for (const { manager } of [a, b]) {
      if (manager.getByChannelId(id)?.pendingOutbound) manager.cancelAndClose(id)
      else manager.setApplicationPolicy(id, null)
    }
  }
}

// The historical trial fixture is part of a frozen evaluation contract.
// Interpose only on the synthetic peers created for this exchange.
function cancellable(api, stop) {
  if (!stop) return api
  function guard(target, methods) {
    return new Proxy(target, {
      get(object, key) {
        const value = Reflect.get(object, key, object)
        if (typeof value !== 'function') return value
        return (...args) => {
          if (methods.includes(key)) stop.throwIfAborted()
          return value.apply(object, args)
        }
      }
    })
  }
  return { ...api, node: { ...api.node,
    createRelayClient: (...args) => guard(api.node.createRelayClient(...args), ['submitPublicationOperation']),
    createPairwiseChannelManagerV2: (...args) => guard(api.node.createPairwiseChannelManagerV2(...args), ['initiate', 'acceptInvitation'])
  } }
}

export async function withPair(checkout, dependencies, run, stop) {
  requireThat(!running && typeof run === 'function')
  const root = mkdtempSync(join(tmpdir(), 'planetary-objective-pair-'))
  const previous = process.env.RESONANCE_CHANNEL_PQ
  // This pinned relay writes one JSON event per stdout write. Keep ordinary
  // launcher output visible and restore the stream on every exit.
  const write = process.stdout.write
  process.stdout.write = function (chunk, ...args) {
    if (typeof chunk === 'string' && chunk.startsWith('{"timestamp":') && chunk.includes('"event":')) return true
    return write.call(this, chunk, ...args)
  }
  running = true
  try {
    stop?.throwIfAborted()
    const api = await load([checkout, dependencies])
    stop?.throwIfAborted()
    const identities = enroll(root)
    let result
    await trial(cancellable(api, stop), async function paired(a, b, id, _relay, core) {
      result = await session(a, b, id, core, identities, run, stop)
    })
    return result
  } finally {
    process.stdout.write = write
    running = false
    if (previous === undefined) delete process.env.RESONANCE_CHANNEL_PQ
    else process.env.RESONANCE_CHANNEL_PQ = previous
    rmSync(root, { recursive: true, force: true })
  }
}
