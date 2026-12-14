import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { reference } from '../src/connection.ts'
import { initialize, loadIdentity, pin, unpin } from '../src/identity.ts'
import { postPeer } from '../src/peer-tls.ts'
import { localPeers } from './local-peers.ts'

test('four independent nodes isolate offers, consent, results, revocation and key replacement', async t => {
  const { oak, elm, north, south, on, os, en, es, logs } = await localPeers(t, 5100)
  const pairs = [on, os, en, es]
  assert.equal(new Set(pairs.flatMap(p => [p.advisor.fingerprint, p.organizer.fingerprint])).size, 8)
  const first = await north.read('oak'), second = await north.read('elm')
  assert.deepEqual(first.peers, ['elm', 'oak'])
  assert.notEqual(first.scope, second.scope)
  assert.equal(first.revision, second.revision)
  const publish = { action: 'publish', scope: 'full' } as const
  const stale = { revision: first.revision, scope: first.scope, command: publish }
  assert.equal((await north.api('elm', stale)).ok, false)
  assert.equal((await north.api(undefined, stale)).ok, false)
  assert.equal((await north.api('elm', { revision: second.revision, command: publish })).ok, false)
  assert.equal((await north.api('unknown')).ok, false)
  // Even another correctly paired client of this same node must fail here.
  const discover = { operation: 'discover' }
  await assert.rejects(postPeer(on.port, { ...on.client, cert: en.client.cert, key: en.client.key }, discover))
  await assert.rejects(postPeer(os.port, on.client, discover))
  await assert.rejects(postPeer(on.port, on.client, { ...discover, peer: 'elm' }))
  const published = await north.act('oak', publish)
  assert.equal(await postPeer(en.port, en.client, discover), null)
  assert.equal(await postPeer(os.port, os.client, discover), null)
  const found = await postPeer(on.port, on.client, discover) as { id: string, source?: string }
  assert.equal(found.id, published.offer.id)
  if (process.env.RESONANCE_CHECKOUT) assert.equal(found.source, 'resonance-fixture')
  await Promise.all([north.act('elm', publish), south.act('oak', publish), south.act('elm', publish)])
  async function invite(a: typeof oak, b: typeof north, size: number) {
    await a.act(b.label, { action: 'start', goal: 'PRIVATE_' + size + ' repair cafe' })
    await a.act(b.label, { action: 'clarify', district: size === 12 ? 'Old Town' : 'Riverside', size })
    await a.act(b.label, { action: 'search' })
    return (await a.act(b.label, { action: 'connect' })).project.connection
  }
  const [one, two, three, four] = await Promise.all([
    invite(oak, north, 12), invite(oak, south, 22), invite(elm, north, 32), invite(elm, south, 42)
  ])
  assert.equal(new Set([one.offer, two.offer, three.offer, four.offer]).size, 4)
  await north.act('elm', { action: 'acceptConnection', id: one.id }, false)
  await north.act('oak', { action: 'acceptConnection', id: one.id })
  await south.act('oak', { action: 'acceptConnection', id: two.id })
  await north.act('elm', { action: 'acceptConnection', id: three.id })
  await south.act('elm', { action: 'declineConnection', id: four.id })
  assert.equal((await elm.act('south', { action: 'refresh' })).project.connection.status, 'declined')
  await elm.act('south', { action: 'contact' }, false)
  async function release(a: typeof oak, b: typeof north) {
    assert.equal((await a.act(b.label, { action: 'refresh' })).project.connection.status, 'connected')
    assert.equal((await b.read(a.label)).view.request, undefined)
    return (await a.act(b.label, { action: 'contact' })).project
  }
  const [task, other, third] = await Promise.all([release(oak, north), release(oak, south), release(elm, north)])
  assert.equal((await north.read('oak')).view.request.size, 12)
  assert.equal((await south.read('oak')).view.request.size, 22)
  assert.equal((await north.read('elm')).view.request.size, 32)
  await north.act('oak', { action: 'evaluate' })
  await north.act('oak', { action: 'learn' })
  await north.act('oak', { action: 'share' })
  assert.equal((await north.read('elm')).view.active, 1)
  const receipt = { operation: 'receive', ref: reference(one), id: task.taskId }
  const rejected = { status: 'withdrawn' }
  for (const pair of [os, en]) {
    assert.deepEqual(await postPeer(pair.port, pair.client, receipt), rejected)
    assert.deepEqual(await postPeer(pair.port, pair.client, { operation: 'exchange', ref: reference(one), ask: task.ask }), rejected)
    assert.equal((await postPeer(pair.port, pair.client, { operation: 'close', ref: reference(one) }) as any).status, 'withdrawn')
  }
  assert.equal((await oak.act('north', { action: 'refresh' })).project.result.status, 'shared')
  assert.equal((await oak.act('south', { action: 'refresh' })).project.result.status, 'pending')
  assert.equal((await elm.act('north', { action: 'refresh' })).project.result.status, 'pending')
  // Revoking one trust relationship leaves both owners' other pairings intact.
  north.home()
  unpin('b', 'oak')
  await assert.rejects(postPeer(on.port, on.client, receipt))
  assert.equal((await north.read('oak')).view.request, undefined)
  assert.equal((await north.read('elm')).view.request.id, third.taskId)
  await north.act('elm', { action: 'evaluate' })
  await north.act('elm', { action: 'share' })
  assert.equal((await elm.act('north', { action: 'refresh' })).project.result.status, 'shared')
  oak.home()
  unpin('a', 'north')
  assert.equal((await oak.read('north')).view.project.trustLost, true)
  assert.equal((await oak.read('south')).view.project.ask.id, other.taskId)
  await Promise.all([oak.stop(), north.stop()])
  north.home()
  const rotated = initialize('b', true, 'oak', 'software')
  pin('b', on.organizer.path, on.organizer.fingerprint, 'oak', on.port)
  oak.home()
  pin('a', rotated.path, rotated.fingerprint, 'north', on.port)
  await Promise.all([north.launch(), oak.launch()])
  assert.equal((await north.read('oak')).view.connection, undefined)
  await oak.act('north', { action: 'contact' }, false)
  assert.equal((await elm.act('north', { action: 'refresh' })).project.result.status, 'shared')
  assert.equal((await oak.act('south', { action: 'refresh' })).project.ask.id, other.taskId)
  // A delayed old enrollment cannot retire a newer one. A malformed
  // packet with a new generation also must leave the accepted task intact.
  await elm.stop()
  elm.home()
  unpin('a', 'south')
  pin('a', es.advisor.path, es.advisor.fingerprint, 'south', es.port)
  const fresh = loadIdentity('a', 'south')!
  await elm.launch()
  await elm.act('south', { action: 'clear' })
  await south.act('elm', publish)
  const next = await invite(elm, south, 51)
  await south.act('elm', { action: 'acceptConnection', id: next.id })
  await release(elm, south)
  await south.stop()
  await south.launch()
  const approved = await south.read('elm')
  await assert.rejects(postPeer(es.port, { ...fresh, generation: es.client.generation }, discover))
  await assert.rejects(postPeer(es.port, { ...fresh, generation: randomUUID() }, { ...discover, hidden: true }))
  assert.deepEqual(await south.read('elm'), approved)
  assert.equal((await south.read('oak')).view.request.id, other.taskId)
  await south.stop()
  await oak.act('south', { action: 'refresh' }, false)
  await oak.act('north', { action: 'clear' })
  await north.act('oak', publish)
  await invite(oak, north, 17)
  const isolated = readFileSync(join(north.dir, 'node-b', 'peer-elm', 'planetary-demo.sqlite')).toString()
  assert.ok(!isolated.includes(task.taskId) && !isolated.includes(one.id))
  assert.ok(!/PRIVATE_\d+ repair cafe|Old Town|BEGIN CERTIFICATE/.test(isolated + logs.join('')))
})
