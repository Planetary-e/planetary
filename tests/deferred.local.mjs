import assert from 'node:assert/strict'
import { fork } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { setTimeout as wait } from 'node:timers/promises'
import { prepareDemo } from '../src/identity.ts'
import { startRelay } from '../src/resonance-browser.mjs'

process.umask(0o077)
const [checkout, deps = checkout, scenario] = process.argv.slice(2)
const cases = ['delivery', 'long', 'cancel', 'expiry', 'revoke', 'paused', 'unpin', 'partition']
assert(checkout, 'Supply a pinned checkout and optionally a prepared dependency directory.')
if (!scenario) {
  // Independent test networks. Each has one relay and two owners sharing
  // a single address. No traffic or credentials cross between cases.
  const results = await Promise.all(cases.map(async name => {
    const child = fork(new URL(import.meta.url), [checkout, deps, name])
    const [code] = await once(child, 'exit')
    return code === 0
  }))
  process.exit(results.every(Boolean) ? 0 : 1)
}
assert(cases.includes(scenario))
const root = realpathSync(mkdtempSync(join(tmpdir(), 'planetary-deferred-')))
process.env.PLANETARY_RUNTIME = root
const children = new Map()
const real = Date.now
let offset = 0
Date.now = () => real() + offset
const start = real()
const log = msg => console.log(scenario, Math.floor((real() - start) / 1000), msg)
let relay
async function up(role) {
  const child = fork(new URL('./deferred-owner.mjs', import.meta.url), [role, String(offset)], {
    env: { PLANETARY_RUNTIME: root, RESONANCE_CHECKOUT: checkout, RESONANCE_DEPENDENCIES: deps,
      PLANETARY_CHANNEL: relay.settings }
  })
  children.set(role, child)
  assert((await once(child, 'message', { signal: AbortSignal.timeout(20000) }))[0].ready)
  log(role + ' started')
}
async function down(role) {
  const child = children.get(role)
  if (!child) return
  children.delete(role)
  if (child.exitCode === null && !child.signalCode) {
    child.kill('SIGKILL')
    await once(child, 'exit')
  }
  log(role + ' offline')
}
async function api(role, command = {}) {
  const child = children.get(role)
  const response = once(child, 'message', { signal: AbortSignal.timeout(20000) })
  child.send(command)
  const [{ result, error }] = await response
  if (error) throw Error(error)
  return result
}
async function until(role, predicate, label, timeout = 90000) {
  const end = Date.now() + timeout
  let snapshot
  do {
    snapshot = await api(role)
    if (predicate(snapshot)) {
      log(role + ' ' + label)
      return snapshot
    }
    await wait(350)
  } while (Date.now() < end)
  throw Error(label + ' timed out ' + JSON.stringify(snapshot.channel))
}
const deposited = role => until(role, s => !s.channel.queued && !s.channel.pending, 'relay accepted')
async function connect() {
  await up('b')
  await up('a')
  await api('b', { action: 'publish', scope: 'full' })
  await api('a', { action: 'start', goal: 'PRIVATE_GOAL_923 repair session' })
  await api('a', { action: 'clarify', district: 'Riverside', size: 14 })
  await api('a', { action: 'search' })
  await until('a', s => s.channel.stage === 'matched', 'matched')
  await api('a', { action: 'requestChannel' })
  await until('b', s => s.channel.stage === 'review', 'review')
  await api('b', { action: 'acceptChannel' })
  await until('a', s => s.channel.stage === 'active', 'channel')
  await api('a', { action: 'search' })
  await until('a', s => s.view.project.offer && s.channel.verified, 'verified offer')
  await api('a', { action: 'connect' })
  const { view } = await until('b', s => s.view.connection?.status === 'pending', 'invitation')
  assert(!view.request)
  await assert.rejects(api('a', { action: 'contact' }))
  await api('b', { action: 'acceptConnection', id: view.connection.id })
  const s = await until('a', s => s.view.project.connection.status === 'connected', 'consent')
  assert(!s.view.project.ask)
  return s.view.project.connection.expires
}
async function trial() {
  const expires = await connect()
  await down('b')
  const terminal = ['cancel', 'expiry', 'unpin'].includes(scenario)
  if (terminal || scenario === 'partition') await api('a', { isolated: true })
  const queued = await api('a', { action: 'contact' })
  assert(queued.channel.queued)
  const id = queued.view.project.taskId
  assert(queued.channel.resumeAt > Date.now(), 'initial consent exhausted the first write allowance')
  if (terminal) {
    if (scenario === 'unpin') {
      const removed = await api('a', { unpin: true })
      assert(removed.view.project.trustLost && !removed.peerReady)
    } else if (scenario === 'cancel') {
      const canceled = await api('a', { action: 'cancel' })
      assert(canceled.view.project.canceled && canceled.channel.closing && !canceled.channel.queued)
    } else {
      await api('a', { advance: expires - Date.now() })
      await until('a', s => s.view.project.result.status === 'expired' && !s.channel.queued, 'expired')
      await api('a', { advance: 0 })
      await assert.rejects(api('a', { action: 'contact' }))
    }
    await down('a')
    await up('a')
    await until('a', s => s.channel.stage === 'stopped' && !s.channel.closing, 'withdrawn')
    if (scenario === 'unpin') {
      const stale = await api('a')
      assert(!stale.peerReady && !stale.channel.queued)
      await assert.rejects(api('a', { action: 'contact' }))
    }
    await up('b')
    const closed = await until('b', s => s.channel.stage === 'stopped', 'closure received')
    assert(!closed.view.request)
    assert(!closed.view.result, 'the pending task must never have reached the adviser')
    return
  }
  if (scenario === 'partition') {
    await until('a', s => s.channel.unavailable && s.channel.queued, 'waiting offline')
    await wait(63000)
    assert((await api('a')).channel.queued)
    await api('a', { isolated: false })
  } else {
    await down('a')
    await up('a')
  }
  if (scenario === 'delivery') {
    const exited = once(children.get('a'), 'exit', { signal: AbortSignal.timeout(90000) })
    await api('a', { crash: true })
    assert.equal((await exited)[1], 'SIGKILL')
    log('crash before local relay receipt')
    children.delete('a')
    await up('a')
  }
  await deposited('a')
  await down('a')
  if (scenario === 'delivery') await wait(63000)
  if (scenario === 'long') {
    await wait(63000)
    offset = 51 * 60_000
    log('advanced isolated test clocks by 51 minutes')
  }
  await up('b')
  const task = await until('b', s => s.view.request, 'received')
  assert.equal(task.view.request.id, id)
  assert.equal(task.view.request.expires, expires)
  assert(!JSON.stringify(task).includes('PRIVATE_GOAL_923'))
  await api('b', { action: 'evaluate' })
  if (scenario === 'paused') await api('b', { action: 'pauseSync' })
  const shared = await api('b', { action: 'share' })
  assert(shared.channel.queued)
  if (scenario === 'paused') {
    await down('b')
    await up('b')
    const held = await api('b')
    assert(held.channel.paused && held.channel.queued)
  } else await deposited('b')
  if (scenario === 'revoke' || scenario === 'paused') {
    if (scenario === 'revoke') await api('b', { isolated: true })
    const revoked = await api('b', { action: 'revoke' })
    assert(revoked.channel.closing && !revoked.view.request && !revoked.channel.queued)
    await down('b')
    await up('b')
    if (scenario === 'paused') await api('b', { action: 'resumeSync' })
    await until('b', s => !s.channel.closing, 'revocation deposited')
    await up('a')
    const closed = await until('a', s => s.channel.stage === 'stopped', 'revocation preempted the waiting result')
    assert.equal(closed.view.project.result.status, 'withdrawn')
    assert(!JSON.stringify(closed).includes('Willow Hall'))
    return
  }
  await down('b')
  if (scenario === 'delivery') await wait(63000)
  await up('a')
  const result = await until('a', s => s.view.project.result.status === 'shared', 'advice')
  assert.deepEqual(result.view.project.result, shared.view.result)
  assert.equal(result.view.project.ask.expires, expires)
  assert(!JSON.stringify(result).includes('LEE_PRIVATE'))
  if (scenario === 'partition') return
  if (scenario === 'long') {
    await api('a', { advance: expires - real() })
    await until('a', s => s.channel.stage === 'stopped' && s.view.project.result.status === 'expired', 'result expired')
    await down('a')
    await up('a')
    assert.equal((await api('a')).view.project.result.status, 'expired')
    return
  }
  await assert.rejects(api('a', { action: 'draft', time: 'Friday', channel: 'email' }))
  assert(!(await api('a')).view.project.invitation)
  await up('b')
  await wait(6000)
  assert((await api('a', { action: 'draft', time: 'Friday', channel: 'email' })).view.project.invitation)
  await api('b', { action: 'revoke' })
  await until('a', s => s.view.project.result.status === 'withdrawn', 'revoked')
}
try {
  prepareDemo()
  relay = await startRelay(root, checkout, deps, true)
  await trial()
  for (const role of children.keys()) await down(role)
  await relay.close()
  relay = undefined
  for (const entry of readdirSync(join(root, 'relay'), { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const bytes = readFileSync(join(entry.parentPath, entry.name))
    for (const marker of ['PRIVATE_GOAL_923', 'LEE_PRIVATE_73', 'Riverside', 'Willow Hall', 'Friday']) {
      assert(!bytes.includes(marker), 'Synthetic marker in relay persistence')
    }
  }
  log('PASS')
} finally {
  for (const role of children.keys()) await down(role)
  await relay?.close()
  rmSync(root, { force: true, recursive: true })
}
