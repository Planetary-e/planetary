import assert from 'node:assert/strict'
import test from 'node:test'
import type { Advisor, District, Organizer } from '../src/contracts.ts'
import { localPeers } from './local-peers.ts'

test('an offline cancellation survives restart and closes only its own peer connection', async t => {
  const { oak, north, south, logs } = await localPeers(t, 5400, true)
  const privateGoal = 'OAK_OFFLINE_PRIVATE repair café'
  const publish = { action: 'publish', scope: 'full' } as const

  async function project(peer: string) {
    const { view } = await oak.read(peer) as { view: Organizer }
    assert.ok(view.project)
    return view.project
  }

  async function advisor(node: typeof north) {
    const { view } = await node.read('oak') as { view: Advisor }
    return view
  }

  async function prepare(node: typeof north, goal: string, district: District, size: number) {
    await node.act('oak', publish)
    await oak.act(node.label, { action: 'start', goal })
    await oak.act(node.label, { action: 'clarify', district, size })
    await oak.act(node.label, { action: 'search' })
    const { offer } = await project(node.label)
    assert.ok(offer)
    return offer
  }

  const offer = await prepare(north, privateGoal, 'Old Town', 17)
  await north.stop()
  await oak.act('north', { action: 'connect' }, false)
  const interrupted = await project('north')
  assert.equal(interrupted.connection?.status, 'inviting')
  assert.equal(interrupted.connection.offer, offer.id)
  assert.equal(interrupted.ask, undefined)
  await oak.act('north', { action: 'contact' }, false)

  // The other workspace can accept and deliver advice during the outage.
  await prepare(south, 'Plan a neighbourhood reading group visit.', 'Riverside', 23)
  await oak.act('south', { action: 'connect' })
  const otherInvite = (await project('south')).connection
  assert.ok(otherInvite)
  await south.act('oak', { action: 'acceptConnection', id: otherInvite.id })
  await oak.act('south', { action: 'refresh' })
  await oak.act('south', { action: 'contact' })
  await south.act('oak', { action: 'evaluate' })
  await south.act('oak', { action: 'share' })
  await oak.act('south', { action: 'refresh' })
  const other = await project('south')
  assert.equal(other.result?.status, 'shared')
  assert.ok(other.ask)

  await north.launch()
  const beforeRetry = await advisor(north)
  assert.equal(beforeRetry.offer?.id, offer.id)
  assert.equal(beforeRetry.connection, undefined)
  assert.equal(beforeRetry.request, undefined)
  await oak.act('north', { action: 'connect' })
  const pending = await advisor(north)
  assert.equal(pending.connection?.status, 'pending')
  assert.equal(pending.connection.id, interrupted.connection.id)
  assert.equal(pending.request, undefined)
  assert.doesNotMatch(JSON.stringify(pending), /OAK_OFFLINE_PRIVATE|Old Town|"size"|"district"/)
  await oak.act('north', { action: 'contact' }, false)
  const approval = { action: 'acceptConnection', id: pending.connection.id } as const
  const oldApproval = await north.read('oak')
  await north.act('oak', approval)
  await oak.act('north', { action: 'refresh' })
  assert.equal((await advisor(north)).request, undefined)
  await oak.act('north', { action: 'contact' })
  const received = await advisor(north)
  assert.deepEqual(received.request, (await project('north')).ask)
  assert.equal(received.request?.district, 'Old Town')
  assert.equal(received.request.size, 17)

  await north.stop()
  await oak.act('north', { action: 'refresh' }, false)
  assert.equal((await project('north')).result?.status, 'pending')
  await north.launch()
  assert.deepEqual((await advisor(north)).request, received.request)
  await north.act('oak', { action: 'evaluate' })
  assert.ok((await advisor(north)).draft)

  await north.stop()
  await oak.act('north', { action: 'cancel' })
  const canceled = await project('north')
  assert.equal(canceled.canceled, true)
  assert.equal(canceled.closePending, true)
  assert.equal(canceled.connection?.id, pending.connection.id)
  await oak.act('north', { action: 'clear' }, false)
  await oak.act('north', { action: 'contact' }, false)
  const beforeRestart = await oak.read('south')
  await oak.stop()
  await oak.launch()
  const restored = await project('north')
  assert.equal(restored.canceled, true)
  assert.equal(restored.closePending, true)
  assert.deepEqual(restored.connection, canceled.connection)
  assert.deepEqual(restored.ask, canceled.ask)
  await oak.act('north', { action: 'clear' }, false)

  const resumedSouth = await oak.read('south')
  assert.notEqual(resumedSouth.scope, beforeRestart.scope)
  const stale = await oak.api('south', {
    revision: resumedSouth.revision, scope: beforeRestart.scope, command: { action: 'refresh' },
  })
  assert.equal(stale.ok, false)
  await stale.text()
  await oak.act('south', { action: 'refresh' })
  assert.deepEqual((await project('south')).ask, other.ask)

  await north.launch()
  // Reconnection alone does not deliver a withdrawal that the peer never received.
  const beforeClose = await advisor(north)
  assert.equal(beforeClose.connection?.status, 'connected')
  assert.deepEqual(beforeClose.request, received.request)
  assert.ok(beforeClose.draft)
  assert.equal((await project('north')).closePending, true)
  await oak.act('north', { action: 'retryClose' })
  const settled = await project('north')
  assert.equal(settled.canceled, true)
  assert.equal(settled.closePending, undefined)
  assert.equal(settled.connection?.status, 'withdrawn')
  assert.equal(settled.connection.id, pending.connection.id)
  const withdrawn = await advisor(north)
  assert.deepEqual(withdrawn.connection, settled.connection)
  assert.equal(withdrawn.request, undefined)
  assert.equal(withdrawn.draft, undefined)
  await north.act('oak', { action: 'share' }, false)
  await oak.act('north', { action: 'retryClose' }, false)

  await oak.act('north', { action: 'clear' })
  await prepare(north, 'Find a venue for a craft swap.', 'Old Town', 18)
  await oak.act('north', { action: 'connect' })
  const replacement = await advisor(north)
  assert.equal(replacement.connection?.status, 'pending')
  assert.notEqual(replacement.connection.id, approval.id)
  const replay = await north.api('oak', {
    revision: oldApproval.revision, scope: oldApproval.scope, command: approval,
  })
  assert.equal(replay.ok, false)
  await replay.text()
  await north.act('oak', approval, false)
  await oak.act('north', { action: 'contact' }, false)
  assert.deepEqual((await advisor(north)).connection, replacement.connection)
  assert.equal((await advisor(north)).request, undefined)

  await oak.act('south', { action: 'refresh' })
  const unaffected = await project('south')
  assert.deepEqual(unaffected.connection, other.connection)
  assert.deepEqual(unaffected.ask, other.ask)
  assert.deepEqual(unaffected.result, other.result)
  assert.equal((await advisor(south)).connection?.status, 'connected')
  assert.doesNotMatch(logs.join(''), /OAK_OFFLINE_PRIVATE/)
})
