import test from 'node:test'
import assert from 'node:assert/strict'
import { unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { reference } from '../src/connection.ts'
import { loadIdentity, pin, recover, unpin } from '../src/identity.ts'
import { postPeer } from '../src/peer-tls.ts'
import { localPeers } from './local-peers.ts'

test('key loss isolates one relationship and requires new bilateral trust and consent', async t => {
  const { oak, north, south, on, logs } = await localPeers(t, 5500, true)
  const publish = { action: 'publish', scope: 'full' } as const
  async function connect() {
    await north.act('oak', publish)
    await oak.act('north', { action: 'start', goal: 'RECOVERY_PRIVATE repair cafe' })
    await oak.act('north', { action: 'clarify', district: 'Old Town', size: 15 })
    await oak.act('north', { action: 'search' })
    const link = (await oak.act('north', { action: 'connect' })).project.connection
    await north.act('oak', { action: 'acceptConnection', id: link.id })
    await oak.act('north', { action: 'refresh' })
    return reference(link)
  }
  const ref = await connect()
  const task = (await oak.act('north', { action: 'contact' })).project.ask
  await north.act('oak', { action: 'evaluate' })
  await north.act('oak', { action: 'share' })
  await south.act('oak', publish)
  // Remove only this disposable synthetic organizer key. The other
  // participant must revoke independently, even if a copy still exists.
  oak.home()
  unlinkSync(join(oak.dir, 'node-a', 'peer-north', 'identity', 'private.json'))
  assert.equal((await oak.read('north')).peerReady, false)
  await oak.stop()
  await oak.launch()
  assert.equal((await oak.read('north')).view.project.trustLost, true)
  await oak.act('south', { action: 'start', goal: 'independent fixture' })
  await oak.act('south', { action: 'clarify', district: 'Riverside', size: 12 })
  const other = (await oak.act('south', { action: 'search' })).project.offer
  assert.ok(other)
  assert.throws(() => recover('a', 'north', 'software'))
  north.home()
  unpin('b', 'oak')
  const receipt = { operation: 'receive', ref, id: task.id }
  const oldCopy = { ...on.client, active: () => true }
  await assert.rejects(postPeer(on.port, oldCopy, receipt))
  assert.equal((await north.read('oak')).view.request, undefined)
  await Promise.all([oak.stop(), north.stop()])
  oak.home()
  unpin('a', 'north')
  const next = recover('a', 'north', 'software')
  assert.notEqual(next.fingerprint, on.organizer.fingerprint)
  assert.equal(loadIdentity('a', 'north'), undefined)
  pin('a', on.advisor.path, on.advisor.fingerprint, 'north', on.port, '127.0.0.1')
  const client = loadIdentity('a', 'north')!
  north.home()
  assert.throws(() => pin('b', next.path, on.organizer.fingerprint, 'oak', on.port, '127.0.0.1'))
  pin('b', next.path, next.fingerprint, 'oak', on.port, '127.0.0.1')
  await Promise.all([oak.launch(), north.launch()])
  await assert.rejects(postPeer(on.port, oldCopy, receipt))
  assert.deepEqual(await postPeer(on.port, client, receipt), { status: 'withdrawn' })
  assert.equal((await oak.read('south')).view.project.offer.id, other.id)
  await oak.act('north', { action: 'contact' }, false)
  await oak.act('north', { action: 'clear' })
  const fresh = await connect()
  assert.notEqual(ref.id, fresh.id)
  assert.equal((await north.read('oak')).view.request, undefined)
  assert.deepEqual(await postPeer(on.port, client, receipt), { status: 'withdrawn' })
  await oak.act('north', { action: 'contact' })
  assert.notEqual((await north.read('oak')).view.request.id, task.id)
  assert.doesNotMatch(logs.join(''), /RECOVERY_PRIVATE|PRIVATE KEY|Old Town/)
})

test('ordinary startup with a private pin permits local cancellation without opening the peer route', async t => {
  const { oak, north, on } = await localPeers(t, 5700)
  await Promise.all([oak.stop(), north.stop()])
  // No network opt-in in this fixture. A private IP must stay in the
  // enrollment even while the operator is working entirely offline.
  const address = '192.168.10.12'
  north.home()
  unpin('b', 'oak')
  pin('b', on.organizer.path, on.organizer.fingerprint, 'oak', on.port, address)
  oak.home()
  unpin('a', 'north')
  pin('a', on.advisor.path, on.advisor.fingerprint, 'north', on.port, address)
  const before = loadIdentity('a', 'north')!
  await Promise.all([oak.launch(), north.launch()])
  assert.equal((await north.read('oak')).routeOffline, true)
  assert.equal((await oak.read('north')).routeOffline, true)
  assert.equal((await oak.read('south')).routeOffline, false)
  await oak.act('north', { action: 'start', goal: 'local fixture' })
  const canceled = await oak.act('north', { action: 'cancel' })
  assert.ok(canceled.project.canceled)
  assert.equal(before.active(), true)
  assert.equal(loadIdentity('a', 'north')?.binding, before.binding)
})
