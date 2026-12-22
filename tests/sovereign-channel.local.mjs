// Optional local transport checks. Only the complete outage rehearsal runs
// decisions in independent processes with persistent owner state.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cooperate } from '../scripts/sovereign-channel.mjs'
import { commitment, createSigner, openSigner } from '../src/signer.ts'
import { Blocked } from '../src/policy.ts'

const { RESONANCE_CHECKOUT: checkout, RESONANCE_DEPENDENCIES: dependencies } = process.env

function signer(role) {
  const { record } = createSigner('software', Buffer.alloc(0), role)
  return { role, ...openSigner(record, 'software', role) }
}

function decisions(deny = () => false) {
  const nodes = { owner: signer('a'), existing: signer('b'), newcomer: signer('b') }
  const events = []
  async function decide(actor, event) {
    events.push({ actor, ...event })
    const { kind, peer, text } = event
    const node = nodes[actor]
    if (deny(actor, event)) return false
    switch (kind) {
      case 'publish':
        assert.equal(event.type, actor === 'owner' ? 'need' : 'offer')
        return true
      case 'connect':
        assert.ok(events.some(e => e.actor === actor && e.kind === 'publish' && e.publicationId === event.publicationId))
        if (actor !== 'owner') assert.ok(events.some(e => e.actor === 'owner' && e.kind === 'connect' &&
          e.matchId === event.matchId && e.publicationId === event.partnerPublicationId && e.partnerPublicationId === event.publicationId))
        return true
      case 'binding':
        return { role: node.role, generation: 'synthetic', binding: actor, publicKey: node.publicKey.toString('base64'),
          peerHash: commitment(nodes[actor === 'owner' ? peer : 'owner'].publicKey) }
      case 'sign': return (await node.sign(Buffer.from(event.digest, 'hex'))).toString('base64')
      case 'question':
        assert.equal(actor, 'owner')
        return 'Can you confirm capacity?'
      case 'reply':
        assert.equal(actor, peer)
        assert.equal(text, 'Can you confirm capacity?')
        return actor === 'existing' ? 'Twelve seats.' : 'Four benches.'
      case 'received':
        assert.equal(actor, 'owner')
        assert.equal(text, peer === 'existing' ? 'Twelve seats.' : 'Four benches.')
        return true
      default: assert.fail('Unexpected worker decision')
    }
  }
  return { events, decide }
}

test('Both peers answer through independently approved Resonance matches', { skip: !checkout }, async () => {
  const { events, decide } = decisions()
  assert.deepEqual(await cooperate(checkout, dependencies, decide), { matches: 2, approvals: 4, messages: 4 })
  assert.deepEqual(events.filter(e => e.kind === 'received').map(e => e.peer), ['existing', 'newcomer'])
  assert.equal(events.filter(e => e.kind === 'connect').length, 4)
})

test('Refusing either side of the match stops the exchange before task disclosure', { skip: !checkout }, async () => {
  for (const actor of ['owner', 'existing']) {
    const { events, decide } = decisions((who, event) => who === actor && event.kind === 'connect')
    await assert.rejects(cooperate(checkout, dependencies, decide), Blocked)
    assert.equal(events.at(-1).actor, actor)
    assert.equal(events.at(-1).kind, 'connect')
    assert.ok(events.every(e => ['publish', 'connect'].includes(e.kind)))
  }
})

test('A relay match cannot replace the expected Planetary contact', { skip: !checkout }, async () => {
  const { events, decide } = decisions()
  await assert.rejects(cooperate(checkout, dependencies, async (actor, event) => {
    const value = await decide(actor, event)
    if (actor === 'owner' && event.kind === 'binding') value.peerHash = commitment(signer('b').publicKey)
    return value
  }), Blocked)
  assert.ok(events.some(e => e.kind === 'sign'))
  assert.ok(!events.some(e => ['question', 'reply', 'received'].includes(e.kind)))
})

test('An existing exchange gives no authority to publish a new offer', { skip: !checkout }, async () => {
  const { events, decide } = decisions((actor, event) => actor === 'newcomer' && event.kind === 'publish')
  await assert.rejects(cooperate(checkout, dependencies, decide), Blocked)
  assert.deepEqual(events.filter(e => e.kind === 'received').map(e => e.peer), ['existing'])
  assert.deepEqual(events.filter(e => e.peer === 'newcomer').map(e => e.kind), ['publish', 'publish'])
})
