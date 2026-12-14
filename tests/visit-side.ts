import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Readable, Writable } from 'node:stream'
import { reference } from '../src/connection.ts'
import { initialize, loadIdentity, pin, recover, unpin, type PeerRole, type Identity } from '../src/identity.ts'
import { postPeer } from '../src/peer-tls.ts'
import { simulator } from './simulator.ts'
import { port, visitLink } from './visit-link.ts'
import { owners, StepFailure } from './visit-owner.ts'
import { visitMail } from './visit-mail.ts'

// Both OSes execute this script. Only the local owner can act on its API.
// No owner state is returned to the other test runner.
export async function visitSide(role: PeerRole, input: Readable, output: Writable, channel: 'email' | 'whatsapp') {
  const previous = process.env.PLANETARY_RUNTIME
  const root = mkdtempSync(join(tmpdir(), 'planetary-visit-'))
  process.env.PLANETARY_RUNTIME = root
  try {
    const device = process.platform === 'linux' ? await simulator() : undefined
    try {
      const link = await visitLink(role, input, output)
      try { await scenario(role, root, channel, link, device?.root) }
      finally { link.close() }
    } finally { device?.restore() }
  } finally {
    if (previous === undefined) delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME = previous
    rmSync(root, { force: true, recursive: true })
  }
}

async function scenario(role: PeerRole, root: string, channel: 'email' | 'whatsapp',
  link: Awaited<ReturnType<typeof visitLink>>, device?: string) {
  const lostRole = channel === 'email' ? 'a' : 'b'
  const local = owners(role, root, device)
  const { act, read, session, restart, audit } = local
  let phase = 'enrollment'
  const project = async () => (await read('a')).project
  async function step(owner: PeerRole, name: string, run: () => Promise<void>) {
    phase = name
    if (role === owner) await run()
    await link.sync()
  }
  const a = (name: string, run: () => Promise<void>) => step('a', name, run)
  const b = (name: string, run: () => Promise<void>) => step('b', name, run)
  let oldApproval: string | undefined
  async function connect(mode: 'interrupt' | 'decline' | 'accept' = 'accept') {
    const interrupt = mode === 'interrupt'
    await b('publish', async () => { await act('b', { action: 'publish', scope: 'full' }) })
    await a('discover and invite', async () => {
      await act('a', { action: 'start', goal: 'GOAL_PRIVATE repair cafe' })
      await act('a', { action: 'clarify', district: 'Riverside', size: 12 })
      await act('a', { action: 'search' })
      assert.ok((await project()).offer)
      let interrupted
      if (interrupt) {
        link.disconnect()
        await act('a', { action: 'connect' }, 'outage')
        interrupted = (await project()).connection
        assert.ok(interrupted.status === 'inviting')
        await restart('a')
        link.reconnect()
      }
      const pending = (await act('a', { action: 'connect' })).project.connection
      assert.ok(pending.status === 'pending' && (!interrupt || pending.id === interrupted.id))
      await act('a', { action: 'contact' }, false)
    })
    await b('adviser consent', async () => {
      const view = await read('b')
      assert.ok(view.connection.status === 'pending' && !view.request && !view.draft)
      assert.ok(!/GOAL_PRIVATE|Riverside|"size"|"district"/.test(JSON.stringify(view)))
      if (interrupt) audit('b', true)
      if (oldApproval) {
        assert.ok(oldApproval !== view.connection.id)
        await act('b', { action: 'acceptConnection', id: oldApproval }, false)
      }
      oldApproval = view.connection.id
      await act('b', { action: 'evaluate' }, false)
      await act('b', { action: mode === 'decline' ? 'declineConnection' : 'acceptConnection', id: view.connection.id })
    })
    await a('check acceptance', async () => {
      await act('a', { action: 'contact' }, false)
      const state = (await act('a', { action: 'refresh' })).project
      if (mode === 'decline') {
        assert.ok(state.connection.status === 'declined' && !state.ask)
        await act('a', { action: 'contact' }, false)
        await act('a', { action: 'clear' })
      } else assert.ok(state.connection.status === 'connected' && !state.ask)
    })
    await b('no automatic task', async () => { assert.ok(!(await read('b')).request) })
  }
  try {
    let identity = initialize(role)
    const protection = device ? 'tpm' : 'enclave'
    assert.ok(identity.protection === protection)
    const path = join(root, 'remote.pem')
    async function enroll(previousPin?: string) {
      const peer = await link.sync({ cert: readFileSync(identity.path, 'utf8'), fingerprint: identity.fingerprint })
      assert.ok(peer)
      writeFileSync(path, peer.cert, { mode: 0o600 })
      if (previousPin && role !== lostRole) assert.throws(() => pin(role, path, previousPin))
      pin(role, path, peer.fingerprint)
      await local.launch(role)
      const state = await session(role)
      assert.ok(state.peerReady && !state.routeOffline && state.protection === protection)
      await link.sync()
      return peer.fingerprint
    }
    const originalPin = await enroll()
    if (role === 'a') await local.launch('c')
    await connect('interrupt')
    let request: string, revision: number
    await b('arm lost receipt', async () => { local.operations.length = 0; await local.dropReceipt() })
    await a('uncertain delivery', async () => {
      await act('a', { action: 'contact' }, 'outage')
      const p = await project()
      assert.ok(p.contacting && p.taskId && !p.ask)
      request = p.taskId
    })
    await b('committed delivery', async () => {
      const state = await session('b')
      const task = state.view.request
      assert.ok(local.lost === 1 && task.size === 12 && task.district === 'Riverside')
      assert.ok(Object.keys(task).sort().join() === 'district,expires,id,offer,size')
      request = task.id
      revision = state.revision
      await restart('b')
    })
    await a('reconcile without resending', async () => {
      await restart('a')
      const prior = link.count
      const p = (await act('a', { action: 'contact' })).project
      assert.ok(link.count - prior === 2 && p.ask.id === request && p.result.status === 'pending')
    })
    await b('one unchanged task', async () => {
      const after = await session('b')
      assert.ok(after.view.request.id === request && after.revision === revision)
      assert.deepEqual(local.operations, ['check', 'exchange', 'check', 'receive'])
      await act('b', { action: 'share' }, false)
      await act('b', { action: 'evaluate' })
      await act('b', { action: 'learn' })
    })
    let attempts = 0
    await a('offline cancellation', async () => {
      link.disconnect()
      await act('a', { action: 'refresh' }, 'outage')
      const before = link.count
      await act('a', { action: 'cancel' })
      attempts = link.count
      assert.equal(attempts, before + 1)
      await restart('a')
      const p = await project()
      assert.ok(p.canceled && p.closePending && p.ask.id === request)
      await act('a', { action: 'clear' }, false)
      await act('a', { action: 'contact' }, false)
      link.reconnect()
    })
    await b('reconnection does not act for owner', async () => {
      const state = await read('b')
      assert.ok(state.connection.status === 'connected' && state.request.id === request && state.draft)
    })
    await a('retry withdrawal', async () => {
      assert.equal(link.count, attempts)
      const state = (await act('a', { action: 'retryClose' })).project
      assert.equal(link.count, attempts + 1)
      assert.ok(state.canceled && !state.closePending && state.connection.status === 'withdrawn')
      await act('a', { action: 'retryClose' }, false)
      await act('a', { action: 'clear' })
    })
    await b('withdrawn draft', async () => {
      const state = await read('b')
      assert.ok(!state.draft && !state.request && state.connection.status === 'withdrawn')
      assert.deepEqual(local.operations, ['check', 'exchange', 'check', 'receive', 'close'])
      await act('b', { action: 'share' }, false)
    })

    await connect('decline')
    await connect()
    let old: Identity, receipt: object
    await a('release before loss', async () => {
      const p = (await act('a', { action: 'contact' })).project
      receipt = { operation: 'receive', ref: reference(p.connection), id: p.ask.id }
      old = loadIdentity('a')!
    })
    await b('share before loss', async () => {
      await act('b', { action: 'evaluate' })
      await act('b', { action: 'share' })
    })
    await a('shared finding before loss', async () => {
      assert.ok((await act('a', { action: 'refresh' })).project.result.status === 'shared')
    })
    await a('mailbox refusal', async () => {
      await act('a', { action: 'draft', time: 'Saturday at 10:00', channel })
      const { thread } = (await act('a', { action: 'connectMail' })).project.mailLink
      await act('c', { action: 'declineMail', thread, channel })
      assert.ok((await act('a', { action: 'checkMail' })).project.mailLink.status === 'declined')
      await act('a', { action: 'send' }, false)
      assert.ok(!(await read('c')).messages.length)
    })
    await step(lostRole, 'lose disposable key', async () => {
      unlinkSync(join(root, 'node-' + role, 'identity', 'private.json'))
      assert.ok(!(await session(role)).peerReady)
      await restart(role)
      assert.ok(!(await session(role)).peerReady)
      assert.throws(() => recover(role))
    })
    phase = 'independent revocation'
    unpin(role)
    if (role === 'b') {
      const view = await read('b')
      assert.ok(!view.request && !view.connection && !view.draft)
    } else assert.ok((await project()).trustLost)
    await local.stop(role)
    await link.sync()
    phase = 'replacement enrollment'
    if (role === lostRole) {
      const replacement = recover(role)
      assert.ok(replacement.fingerprint !== identity.fingerprint && replacement.protection === protection)
      identity = replacement
      assert.ok(loadIdentity(role) === undefined)
    }
    await enroll(originalPin)
    await a('retired credentials and grants', async () => {
      const probe = { operation: 'discover' }
      await assert.rejects(postPeer(port, { ...old, active: () => true }, probe))
      const current = loadIdentity('a')
      assert.ok(await postPeer(port, current, probe) === null)
      // Only test an old receipt against the original adviser identity.
      if (lostRole === 'a') {
        const result = await postPeer(port, current, receipt) as { status: string }
        assert.ok(result.status === 'withdrawn')
      }
      await act('a', { action: 'contact' }, false)
      await act('a', { action: 'clear' })
    })
    await connect()
    await a('fresh task', async () => { await act('a', { action: 'contact' }) })
    await b('private evaluation', async () => {
      const state = await act('b', { action: 'evaluate' })
      assert.ok(state.draft && state.active === 2 && state.result.status === 'pending')
    })
    await a('no premature finding', async () => {
      const state = (await act('a', { action: 'refresh' })).project
      assert.ok(state.result.status === 'pending' && !state.result.finding)
      await act('a', { action: 'draft', time: 'Tuesday', channel: 'email' }, false)
    })
    await b('release finding', async () => { await act('b', { action: 'share' }) })
    await a('mailbox review and confirmation', async () => {
      await act('a', { action: 'refresh' })
      await visitMail(act, read, restart, channel)
      audit('a')
      await act('a', { action: 'clear' })
      assert.ok(!(await project()) && !(await read('c')).connections.length)
      audit('a')
      audit('c')
    })
    await b('final withdrawal and privacy', async () => {
      const state = await read('b')
      assert.ok(!state.request && !state.draft && state.connection.status === 'withdrawn')
      assert.ok((await act('b', { action: 'rollback' })).active === 1)
      audit('b')
    })
  } catch (error) {
    if (error instanceof StepFailure) throw Error(phase + ' ' + error.message)
    const location = error instanceof Error ? error.stack?.match(/visit-\w+\.ts:\d+/)?.[0] : ''
    throw Error(role + ' failed during ' + phase + ' ' + (location ?? ''))
  } finally {
    await local.shutdown()
  }
}

if (process.platform === 'linux' && process.argv[2] === '--container') {
  const role = process.argv[3]
  assert.ok(role === 'a' || role === 'b')
  const channel = process.argv[4]
  assert.ok(channel === 'email' || channel === 'whatsapp')
  await visitSide(role, process.stdin, process.stdout, channel)
}
