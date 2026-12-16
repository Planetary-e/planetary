import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import type { Command, Connection, Organizer, Result } from '../src/contracts.ts'
import { hour } from '../src/policy.ts'
import { expire, reference } from '../src/connection.ts'
import { incoming, type Collaboration } from '../src/transport.ts'
import { advise, expireProject, newAdvisor, organize } from '../src/workflow.ts'
import { invite, testMailConnection } from './connections.ts'

function fixture() {
  const b = newAdvisor()
  advise(b, { action: 'publish', scope: 'full' }, 0)
  const a: Organizer = { role: 'a', project: { id: randomUUID(), goal: 'PRIVATE', question: 'where?',
    size: 12, district: 'Old Town', offer: { ...b.offer! } } }
  const p = a.project!
  const control = { now: 1, loseInvite: false, loseRequest: false, sent: 0, replies: 0 }
  const wire: unknown[] = []
  const peer: Collaboration = {
    async discoverCollaborators() { return b.offer },
    async connection(operation, ref) {
      wire.push({ operation, ref })
      const receipt = incoming(b, { operation, ref }, control.now) as Connection
      if (operation === 'invite' && control.loseInvite) throw Error('Lost invitation receipt')
      return receipt
    },
    async exchangeTask(ref, ask) {
      control.sent++
      const result = incoming(b, { operation: 'exchange', ref, ask }, control.now) as Result
      if (control.loseRequest) throw Error('Lost task receipt')
      return result
    },
    async receiveResult(ref, id) {
      return (incoming(b, { operation: 'receive', ref, id }, control.now) as Result | null) ?? undefined
    }
  }
  const mail: Parameters<typeof organize>[3] = {
    connection: testMailConnection,
    async send() { assert.fail('Unexpected outbound message') },
    async delivered() { return false },
    async replies() { control.replies++; return [] }
  }
  const act = (command: Command) => organize(a, command, peer, mail, () => control.now)
  const accept = () => advise(b, { action: 'acceptConnection', id: b.connection!.id }, control.now)
  async function connect() {
    await act({ action: 'connect' })
    accept()
    await act({ action: 'refresh' })
  }
  async function draft() {
    await connect()
    await act({ action: 'contact' })
    advise(b, { action: 'evaluate' }, 1)
    advise(b, { action: 'share' }, 1)
    await act({ action: 'refresh' })
    await act({ action: 'draft', time: 'Friday', channel: 'email' })
    await act({ action: 'connectMail' })
  }
  return { p, b, control, wire, peer, mail, act, accept, connect, draft }
}

test('discovery and consent transmit no task information and require a separate release', async () => {
  const { p, b, act, wire, control, accept } = fixture()
  await assert.rejects(act({ action: 'contact' }))
  assert.deepEqual(wire, [])
  await act({ action: 'connect' })
  assert.equal(p.connection!.status, 'pending')
  const ref = reference(p.connection!)
  assert.notEqual(ref.id, p.id)
  assert.deepEqual(wire, [{ operation: 'invite', ref }])
  await assert.rejects(act({ action: 'contact' }))
  await assert.rejects(act({ action: 'search' }))
  await assert.rejects(act({ action: 'clarify', district: 'Riverside', size: 42 }))
  assert.throws(() => advise(b, { action: 'evaluate' }, 1))
  accept()
  await assert.rejects(act({ action: 'contact' }))
  await act({ action: 'refresh' })
  assert.equal(control.sent, 0)
  assert.equal(b.request, undefined)
  assert.doesNotMatch(JSON.stringify(wire), /PRIVATE|size|district|Old Town/)
  await act({ action: 'contact' })
  assert.equal(control.sent, 1)
  assert.notEqual(p.ask!.id, p.id)
  assert.notEqual(p.ask!.id, ref.id)
  await assert.rejects(act({ action: 'contact' }))
})

test('invitations are exact, single-use, cannot carry bodies or approve themselves', () => {
  const { b } = fixture()
  const ref = { id: randomUUID(), offer: b.offer!.id, expires: b.offer!.expires }
  for (const packet of [{ operation: 'accept', ref }, { operation: 'invite', ref, body: 'hidden' },
    { operation: 'invite', ref: { ...ref, status: 'connected' } }, { operation: 'invite', ref: { ...ref, id: 'hidden' } }]) {
    assert.throws(() => incoming(b, packet as Parameters<typeof incoming>[1], 1))
  }
  assert.equal(b.connection, undefined)
  incoming(b, { operation: 'close', ref }, 1)
  assert.deepEqual(incoming(b, { operation: 'invite', ref }, 2), { ...ref, status: 'withdrawn' })
  const live = invite(b)
  assert.equal(incoming(b, { operation: 'discover' }, 2), null)
  assert.throws(() => advise(b, { action: 'acceptConnection', id: ref.id }, 2))
  advise(b, { action: 'declineConnection', id: live.id }, 2)
  assert.deepEqual(incoming(b, { operation: 'invite', ref: live }, 3), { ...live, status: 'declined' })
  assert.throws(() => advise(b, { action: 'acceptConnection', id: live.id }, 3))
  advise(b, { action: 'publish', scope: 'full' }, 3)
  assert.deepEqual(incoming(b, { operation: 'invite', ref: live }, 4), { ...live, status: 'withdrawn' })
  assert(b.offer)
})

test('lost invitation receipt, cancellation and reordered replay never create a second grant', async () => {
  for (const cancel of [true, false]) {
    const { p, b, act, control, accept } = fixture()
    control.loseInvite = true
    await assert.rejects(act({ action: 'connect' }), /Lost invitation/)
    assert.equal(p.connection!.status, 'inviting')
    const ref = reference(p.connection!)
    accept()
    control.loseInvite = false
    if (!cancel) {
      await act({ action: 'connect' })
      assert.deepEqual(p.connection, { ...ref, status: 'connected' })
    }
    await act({ action: 'cancel' })
    assert.deepEqual(incoming(b, { operation: 'invite', ref }, 2), { ...ref, status: 'withdrawn' })
    assert.equal(control.sent, 0)
    await assert.rejects(act({ action: 'contact' }))
  }
})

test('wrong binding, extra fields, expiry at acceptance or during recheck fail closed', async () => {
  const f = fixture()
  await f.act({ action: 'connect' })
  f.control.now = hour
  assert.throws(f.accept)
  await f.act({ action: 'refresh' })
  assert.equal(f.p.connection!.status, 'expired')
  for (const fault of ['id', 'offer', 'expires', 'payload', 'late', 'disconnect']) {
    const { p, b, act, peer, control, connect } = fixture()
    await connect()
    if (fault === 'disconnect') advise(b, { action: 'disconnect', id: b.connection!.id }, 1)
    else peer.connection = async (_, ref) => {
      if (fault === 'late') control.now = ref.expires
      return { ...ref, status: 'connected', ...(fault === 'late' ? {} : { [fault]: randomUUID() }) }
    }
    if (fault === 'late' || fault === 'disconnect') await act({ action: 'contact' })
    else await assert.rejects(act({ action: 'contact' }))
    assert.equal(control.sent, 0)
    assert.equal(p.ask, undefined)
  }
})

test('a different connection, substituted task or closed connection cannot read or overwrite a finding', async () => {
  const { p, b, draft } = fixture()
  await draft()
  const ref = reference(p.connection!), ask = p.ask!
  const receive = { operation: 'receive', ref, id: ask.id } as const
  assert.deepEqual(incoming(b, receive, 2), b.result)
  for (const other of [{ ...ref, id: randomUUID() }, { ...ref, offer: randomUUID() }, { ...ref, expires: hour - 1 }]) {
    assert.deepEqual(incoming(b, { ...receive, ref: other }, 2), { status: 'withdrawn' })
    assert.deepEqual(incoming(b, { operation: 'exchange', ref: other, ask }, 2), { status: 'withdrawn' })
  }
  assert.throws(() => incoming(b, { operation: 'exchange', ref, ask: { ...ask, id: randomUUID() } }, 2))
  advise(b, { action: 'disconnect', id: ref.id }, 3)
  assert.equal(b.request, undefined)
  assert.equal(b.draft, undefined)
  assert.deepEqual(incoming(b, receive, 4), { status: 'withdrawn' })
  assert.throws(() => advise(b, { action: 'learn' }, 4))
})

test('after lost task acknowledgment, withdrawal is never treated as a missing delivery', async () => {
  const { b, act, control, connect, p } = fixture()
  await connect()
  control.loseRequest = true
  await assert.rejects(act({ action: 'contact' }), /Lost task/)
  for (const action of ['evaluate', 'share', 'revoke'] as const) advise(b, { action }, 1)
  await act({ action: 'contact' })
  assert.equal(control.sent, 1)
  assert.equal(p.result?.status, 'withdrawn')
})

test('a remote refusal counts as closed even if Alex canceled before seeing the decision', async () => {
  const { p, mail, act, draft } = fixture()
  await draft()
  mail.connection = async (_, ref) => ({ ...ref, status: 'declined' })
  await act({ action: 'cancel' })
  assert(!p.closePending)
  await act({ action: 'clear' })
})

test('fresh confirmation of both owners is needed at dispatch and reply retrieval', async () => {
  const { p, b, mail, act, draft, control } = fixture()
  await draft()
  await assert.rejects(act({ action: 'send' }))
  await act({ action: 'checkMail' })
  mail.connection = async (_, ref) => {
    advise(b, { action: 'revoke' }, 2)
    return { ...ref, status: 'connected' }
  }
  await act({ action: 'send' })
  assert.equal(p.sent, undefined)
  assert.equal(p.result?.status, 'withdrawn')
  p.sent = true
  mail.connection = async (_, ref) => ({ ...ref, status: 'withdrawn' })
  await act({ action: 'refresh' })
  assert.equal(control.replies, 0)
})

test('legacy snapshots never imply mutual consent', async () => {
  const { b, p, draft } = fixture()
  await draft()
  delete p.connection
  delete b.connection
  expire(b, 5)
  expireProject(p, 5)
  assert.equal(b.request, undefined)
  assert.equal(b.draft, undefined)
  assert.equal(p.result?.status, 'withdrawn')
})

test('the mailbox grant can expire before the venue grant and cannot be silently extended', async () => {
  const { p, act, draft, control } = fixture()
  await draft()
  await act({ action: 'checkMail' })
  assert.equal(p.mailLink!.expires, control.now + hour / 2)
  control.now = p.mailLink!.expires
  expireProject(p, control.now)
  assert.equal(p.mailLink!.status, 'expired')
  assert.equal(p.connection!.status, 'connected')
  await assert.rejects(act({ action: 'send' }))
  await assert.rejects(act({ action: 'connectMail' }))
  await act({ action: 'end' })
  assert.equal(p.connection!.status, 'withdrawn')
})

test('clock headroom shortens new offers without relaxing the deadline on any retry', () => {
  const b = newAdvisor()
  const issued = 90_000
  advise(b, { action: 'publish', scope: 'full' }, issued)
  const expires = b.offer!.expires
  assert.equal(expires, issued + hour - 120_000)
  assert.ok(expires <= hour)
  const ref = { id: randomUUID(), offer: b.offer!.id, expires }
  const invite = { operation: 'invite', ref } as const
  assert.deepEqual(incoming(b, { ...invite, ref: { ...ref, expires: expires + 1 } }, issued),
    { ...ref, expires: expires + 1, status: 'withdrawn' })
  assert.deepEqual(incoming(b, invite, issued), { ...ref, status: 'pending' })
  advise(b, { action: 'acceptConnection', id: ref.id }, issued)
  assert.deepEqual(incoming(b, invite, expires - 1), { ...ref, status: 'connected' })
  assert.deepEqual(incoming(b, invite, expires), { ...ref, status: 'expired' })
  assert.deepEqual(incoming(b, invite, issued), { ...ref, status: 'withdrawn' })
  assert.throws(() => incoming(b, { ...invite, ref: { ...ref, expires: hour + 1 } }, 0))
})

test('checking an uncertain task never resends, including when there is no receipt', async () => {
  const { p, peer, control, act, connect } = fixture()
  await connect()
  await assert.rejects(act({ action: 'checkTask' }))
  const exchange = peer.exchangeTask
  peer.exchangeTask = async () => { throw Error('before dispatch') }
  await assert.rejects(act({ action: 'contact' }))
  const id = p.taskId
  await act({ action: 'checkTask' })
  assert.ok(p.contacting && p.receiptMissing && !p.ask)
  assert.equal(control.sent, 0)
  peer.exchangeTask = exchange
  control.loseRequest = true
  await assert.rejects(act({ action: 'contact' }))
  await act({ action: 'checkTask' })
  assert.ok(!p.receiptMissing && !p.contacting)
  assert.equal(p.taskId, id)
  assert.equal(control.sent, 1)
})

test('an uncertain email can be verified without a second dispatch', async () => {
  const { p, mail, act, draft } = fixture()
  await draft()
  await act({ action: 'checkMail' })
  let sent = 0
  mail.send = async () => { sent++; throw Error('unknown outcome') }
  await assert.rejects(act({ action: 'send' }))
  await act({ action: 'checkDelivery' })
  assert.ok(p.mailUncertain && p.receiptMissing && !p.sent)
  mail.delivered = async (id, channel) => id === p.invitation?.id && channel === p.invitation.channel
  await act({ action: 'checkDelivery' })
  assert.ok(p.sent && !p.mailUncertain && !p.receiptMissing)
  assert.equal(sent, 1)
})
