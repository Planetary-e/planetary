// Disposable Decision 112 transport. The trusted supervisor can see the
// synthetic exchange. Publication and channel keys stay in the fixture.
// Planetary identity keys and the decisions stay in the restarted workers.
import { randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { line, requireThat } from '../src/policy.ts'
import { contact, control, policy } from '../src/resonance-handoff.mjs'
import { deliver, load, trial } from '../tests/resonance-fixture.mjs'

const protocol = 'planetary.objective'
let running = false

// Keep the historical relay trial intact. Interpose only on the two clients
// and managers created for this match. The real manager must still reject
// the fixture's deliberately incorrect offer before the owner can approve.
function reviewed(api, peer, decide, result) {
  function guard(target, methods) {
    return new Proxy(target, {
      get(object, key) {
        const method = Reflect.get(object, key, object)
        if (typeof method !== 'function') return method
        if (!Object.hasOwn(methods, key)) return method.bind(object)
        return async (...args) => {
          await methods[key](...args)
          return method.apply(object, args)
        }
      }
    })
  }
  let match
  const publications = new Map()
  const actors = ['owner', peer]
  function createRelayClient(...args) {
    return guard(api.node.createRelayClient(...args), {
      async submitPublicationOperation({ publicationId, itemType: type }) {
        const actor = type === 'need' ? 'owner' : peer
        requireThat(['need', 'offer'].includes(type) && publicationId && !publications.has(actor))
        requireThat(await decide(actor, { kind: 'publish', peer, type, publicationId }) === true)
        publications.set(actor, publicationId)
      }
    })
  }
  function createPairwiseChannelManagerV2(store, client) {
    const actor = actors.shift()
    requireThat(actor)
    const other = actor === 'owner' ? peer : 'owner'
    const manager = api.node.createPairwiseChannelManagerV2(store, client)
    async function approve(matchId) {
      const publicationId = publications.get(actor), partnerPublicationId = publications.get(other)
      requireThat(publicationId && partnerPublicationId && matchId &&
        store.listMailboxMatches().some(m => m.matchId === matchId && m.partnerPublicationId === partnerPublicationId))
      requireThat(await decide(actor, { kind: 'connect', peer, matchId, publicationId, partnerPublicationId }) === true)
      result.approvals++
    }
    return guard(manager, {
      async initiate(matchId) {
        requireThat(actor === 'owner' && !match)
        await approve(matchId)
        match = matchId
      },
      async acceptInvitation(matchId, offerId) {
        requireThat(actor === peer && matchId === match)
        const [invite] = manager.listPendingInvitations(publications.get(actor))
        requireThat(invite?.hybrid && invite.matchId === match && invite.partnerPublicationId === publications.get(other))
        if (offerId === 'wrong-offer' && offerId !== invite.offerId) return
        requireThat(offerId === invite.offerId)
        await approve(matchId)
      }
    })
  }
  return { ...api, node: { ...api.node, createRelayClient, createPairwiseChannelManagerV2 } }
}

async function exchange(a, b, id, core, peer, decide, totals) {
  const end = Date.now() + 60_000
  async function endpoint(node, actor, role) {
    const pin = await decide(actor, { kind: 'binding', peer })
    requireThat(pin.role === role && pin.binding && pin.generation)
    node.manager.setApplicationPolicy(id, policy(control))
    return contact(core, () => node.manager, id, {
      role, binding: pin.binding, generation: pin.generation, peerHash: pin.peerHash,
      publicKey: Buffer.from(pin.publicKey, 'base64'), allowed: true, active: () => Date.now() < end,
      async sign(bytes) {
        const signature = await decide(actor, { kind: 'sign', peer, digest: bytes.toString('hex') })
        return Buffer.from(signature, 'base64')
      }
    }, end, protocol)
  }
  const x = await endpoint(a, 'owner', 'a'), y = await endpoint(b, peer, 'b')
  const until = Math.min(x.until, y.until)
  const nonce = await deliver(a, b, id, control, x.challenge, until)
  const reply = await deliver(b, a, id, control, { challenge: y.challenge, proof: await y.answer(nonce) }, until)
  x.verify(reply.proof)
  y.verify(await deliver(a, b, id, control, await x.answer(reply.challenge), until))
  for (const node of [a, b]) node.manager.setApplicationPolicy(id, policy(protocol))

  function check() { x.check(); y.check() }
  const request = randomUUID()
  async function send(from, to, kind, text) {
    check()
    requireThat(line(text, 500) === text)
    const payload = { kind, request, text }
    const result = await deliver(from, to, id, protocol, payload, until)
    check()
    requireThat(isDeepStrictEqual(result, payload) && !a.history().length && !b.history().length)
    totals.messages++
    return result.text
  }
  check()
  const question = await send(a, b, 'question', await decide('owner', { kind: 'question', peer }))
  const text = await send(b, a, 'contribution', await decide(peer, { kind: 'reply', peer, text: question }))
  requireThat(await decide('owner', { kind: 'received', peer, text }) === true)
}

export async function cooperate(checkout, dependencies = checkout, decide) {
  requireThat(!running && typeof decide === 'function')
  running = true
  const previous = process.env.RESONANCE_CHANNEL_PQ
  const write = process.stdout.write
  // The pinned relay emits identifiers in JSON lines. Never include these in
  // the outage report. The synthetic supervisor runs one trial at a time.
  process.stdout.write = function (chunk, ...args) {
    if (typeof chunk === 'string' && chunk.startsWith('{"timestamp":') && chunk.includes('"event":')) return true
    return write.call(this, chunk, ...args)
  }
  try {
    const api = await load([checkout, dependencies])
    const result = { matches: 0, approvals: 0, messages: 0 }
    for (const peer of ['existing', 'newcomer']) {
      await trial(reviewed(api, peer, decide, result), async function manual(a, b, id, _relay, core) {
        result.matches++
        requireThat(result.approvals === 2 * result.matches)
        await exchange(a, b, id, core, peer, decide, result)
      })
    }
    return result
  } finally {
    process.stdout.write = write
    if (previous === undefined) delete process.env.RESONANCE_CHANNEL_PQ
    else process.env.RESONANCE_CHANNEL_PQ = previous
    running = false
  }
}
