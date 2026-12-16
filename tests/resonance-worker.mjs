// The controller survives SIGKILL of its own disposable node. Only public
// pins, step names and pass/fail metadata cross the test control pipe.
import assert from 'node:assert/strict'
import { fork } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { initialize, loadIdentity, pin, unpin } from '../src/identity.ts'
import { visitWindow } from '../src/policy.ts'
import { packages, registerCheckoutExports, desktopRevision } from '../src/resonance-loader.mjs'
import { selectRelationship, session, withdrawListing } from '../src/resonance-session.mjs'
import { store } from '../src/storage.ts'
import { advise, organize } from '../src/workflow.ts'
import { attachSimulator, simulator } from './simulator.ts'
import { visitLink } from './visit-link.ts'

const [mode, role, port, ...paths] = process.argv.slice(2)
const linux = process.platform === 'linux'
const markers = /Riverside|GOAL_PRIVATE|LEE_PRIVATE|RAW_PRIVATE/
const location = error => error.stack?.split('\n').flatMap(line =>
  line.match(/([\w.-]+\.(?:mjs|ts):\d+):/)?.[1] ?? []).slice(0, 5)

async function controller() {
  const root = mkdtempSync(join(tmpdir(), 'planetary-owner-'))
  const device = linux ? await simulator() : undefined
  const link = await visitLink(linux ? 'a' : 'b', process.stdin, process.stdout, [+port], 120000)
  let child
  try {
    for (;;) {
      const command = await link.sync()
      if (command.action === 'end') break
      if (command.action === 'partition') link.disconnect()
      if (!child) {
        child = fork(new URL(import.meta.url), ['node', role, port, ...paths], {
          env: { HOME: process.env.HOME, PATH: process.env.PATH, TMPDIR: root,
            PLANETARY_RUNTIME: root, TEST_TPM_ROOT: device?.root },
          stdio: ['ignore', 'ignore', 'ignore', 'ipc']
        })
      }
      const result = await new Promise((resolve, reject) => {
        const exit = (code, signal) => {
          child = undefined
          if (signal === 'SIGKILL' && command.action.startsWith('crash')) resolve({ killed: true })
          else reject(Error('Unexpected node exit'))
        }
        child.once('exit', exit)
        child.once('message', value => {
          child.off('exit', exit)
          resolve(value)
        })
        child.send(command)
      })
      assert.doesNotMatch(JSON.stringify(result), markers)
      if (command.action === 'partition') link.reconnect()
      await link.sync(result)
    }
  } finally {
    if (child) {
      const exit = once(child, 'exit')
      child.kill()
      await exit
    }
    link.close()
    device?.restore()
    rmSync(root, { recursive: true, force: true })
  }
}

// The host validates the checkout + lockfile before sending a git archive
// of exactly that revision to an offline, read-only container.
async function dependencies() {
  process.env.RESONANCE_CHANNEL_PQ = 'require-hybrid'
  if (!linux) return packages(...paths, desktopRevision)
  const hooks = registerCheckoutExports('/tmp/resonance', '/tmp/resonance')
  try {
    return { core: await import('@resonance/core'), node: await import('@resonance/node') }
  } finally { hooks.deregister() }
}

async function worker() {
  if (linux) attachSimulator(process.env.TEST_TPM_ROOT)
  const root = process.env.PLANETARY_RUNTIME
  const local = store(role)
  const { core, node } = await dependencies()
  const file = name => join(root, name)
  const relayUrl = 'ws://127.0.0.1:' + port
  const view = () => local.load().view
  let offline = false, crash = false, client, manager, db, act, publication, identity, id
  const kill = () => process.kill(process.pid, 'SIGKILL')
  async function open() {
    identity = loadIdentity(role)
    local.bind(identity.binding)
    const secret = readFileSync(file('secret'))
    db = await node.openStoreAsync(file('resonance.sqlite'), secret)
    client = node.createRelayClient({ relayUrl,
      hybridResponsePins: new Map([[relayUrl, JSON.parse(readFileSync(file('pin')))]]),
      assertDirectExchangeAllowed() { if (offline) throw Error('offline fixture') } })
    manager = node.createPairwiseChannelManagerV2(db, client)
    const transmit = manager.sendApplication
    manager.sendApplication = (id, frame, expires) => {
      const bytes = Buffer.from(frame.payload, 'base64').toString('utf8')
      assert.doesNotMatch(bytes, /RAW_PRIVATE|GOAL_PRIVATE|LEE_PRIVATE/)
      if (/Riverside/.test(bytes)) {
        const owner = view()
        const link = owner.connection ?? owner.project?.connection
        assert.ok(link?.status === 'connected' && link.expires >= expires)
        if (role === 'a') assert.ok(owner.project.contacting)
        else assert.equal(owner.result.status, 'shared')
      }
      return transmit(id, frame, expires)
    }
    const remove = manager.removeApplicationMessage
    manager.removeApplicationMessage = (...args) => {
      if (crash) kill()
      return remove(...args)
    }
  }
  function resume() {
    id = manager.list()[0].channelId
    act = session(core, local, identity, manager)
  }
  async function step({ action, card, relay }) {
    if (action === 'init') {
      const own = initialize(role)
      assert.equal(own.protection, linux ? 'tpm' : 'enclave')
      writeFileSync(file('secret'), randomBytes(32), { mode: 0o600, flag: 'wx' })
      writeFileSync(file('pin'), JSON.stringify(relay), { mode: 0o600, flag: 'wx' })
      return { fingerprint: own.fingerprint, cert: readFileSync(own.path, 'utf8') }
    }
    if (action === 'publish') {
      writeFileSync(file('peer'), card.cert, { mode: 0o600, flag: 'wx' })
      pin(role, file('peer'), card.fingerprint)
      await open()
      const current = local.load()
      const now = Date.now()
      if (role === 'b') advise(current.view, { action: 'publish', scope: 'full' }, now)
      else {
        await organize(current.view, { action: 'start', goal: 'GOAL_PRIVATE repair cafe' })
        await organize(current.view, { action: 'clarify', district: 'Riverside', size: 12 })
      }
      local.save(current)
      const type = role === 'a' ? 'need' : 'offer'
      const keys = core.generatePublicationKeyMaterial()
      const record = core.createPublicationRecord({ groupId: 'public', fingerprintEpoch: 'pilot-static-v1',
        fingerprint: new Uint8Array(64).fill(42), itemType: type, createdAt: now, expiresAt: now + visitWindow }, keys)
      db.insertItem({ id: type, type, rawText: 'RAW_PRIVATE', embedding: new Float32Array([1, 0]), privacyLevel: 'medium' })
      db.insertPublication(type, record, keys)
      publication = record.publicationId
      manager.setInvitationPolicy(publication, 'review')
      assert.equal((await client.submitPublicationOperation(record)).status, 'ok')
      return
    }
    if (action === 'match' || action === 'review' || action === 'activate') {
      await manager.syncMailboxes({ publicationIds: [publication], relationshipIds: [], receiveOnly: true })
      const matches = db.listMailboxMatches()
      assert.equal(matches.length, 1)
      if (action === 'match') {
        if (role === 'a') await manager.initiate(matches[0].matchId)
        return
      }
      if (action === 'review') {
        assert.equal(manager.list().length, 0)
        const [review] = manager.listPendingInvitations(publication)
        assert.ok(review.hybrid && review.matchId === matches[0].matchId)
        await manager.acceptInvitation(review.matchId, review.offerId)
      }
      selectRelationship(local, identity, manager, manager.getByMatchId(matches[0].matchId).channelId)
      resume()
      await assert.rejects(act({ action: 'receive' }))
      return
    }
    if (action === 'withdraw') {
      const item = role === 'a' ? 'need' : 'offer'
      await withdrawListing(core, db, client, item)
      assert.ok(db.getPublicationForItem(item).tombstone)
      return
    }
    if (action === 'declined') {
      await act({ action: 'refresh' })
      assert.equal(view().project.connection.status, 'declined')
      await assert.rejects(act({ action: 'contact' }))
      assert.ok(!view().project.ask)
      return
    }
    if (action === 'restart') {
      await open()
      resume()
      await assert.rejects(act({ action: 'receive' }))
      return
    }
    if (action === 'partition') {
      assert.ok(linux)
      const before = local.load()
      await assert.rejects(act({ action: 'poll' }))
      assert.deepEqual(local.load(), before)
      return
    }
    if (action === 'restored') {
      assert.equal(await act({ action: 'poll' }), true)
      return
    }
    if (action === 'crashOffline') {
      assert.equal(manager.listApplicationMessages(id).length, 0)
      assert.ok(!view().request)
      kill()
      return
    }
    if (action === 'recoverMailbox') {
      assert.ok(!view().request)
      await act({ action: 'begin' })
      assert.equal(manager.listApplicationMessages(id).length, 1)
      await assert.rejects(act({ action: 'receive' }))
      assert.ok(!view().request)
      return
    }
    if (action === 'crashReceive') {
      crash = true
      await act({ action: 'receive' })
      assert.fail()
    }
    if (action === 'checkCommit') {
      const rows = manager.listApplicationMessages(id)
      assert.equal(rows.length, 1)
      assert.ok(local.db.prepare('SELECT 1 FROM resonance_receipt WHERE message=?').get(rows[0].messageId))
      if (role === 'b') assert.ok(view().request?.size === 12 && !view().draft && view().result.status === 'pending')
      else assert.equal(view().project.result.status, 'shared')
      const before = local.load().revision
      await act({ action: 'begin' })
      assert.equal(manager.listApplicationMessages(id).length, 0)
      assert.equal(local.load().revision, before)
      return
    }
    if (action === 'premature') {
      await assert.rejects(act({ action: 'contact' }))
      assert.ok(!view().project.ask)
      return
    }
    if (action === 'crashStop') {
      const send = manager.sendApplication
      manager.sendApplication = (...args) => {
        offline = true
        return send(...args)
      }
      await assert.rejects(act({ action: 'contact' }), /offline fixture/)
      assert.equal(manager.getByChannelId(id).pendingOutbound.kind, 'channel-message')
      // Interrupt after the durable local stop, before the queued send
      // is replaced by a close in the independent Resonance store.
      manager.cancelAndClose = kill
      await act({ action: 'stop' })
      assert.fail()
    }
    if (action === 'retryStop') {
      assert.ok(view().project.canceled)
      await assert.rejects(act({ action: 'begin' }))
      assert.equal(await act({ action: 'stop' }), 'not-sent')
      return
    }
    if (action === 'closed') {
      assert.equal(await act({ action: 'poll' }), false)
      assert.equal(manager.listApplicationMessages(id).length, 0)
      assert.ok(!view().request && !view().draft && view().connection.status === 'withdrawn')
      await assert.rejects(act({ action: 'begin' }))
      return
    }
    if (action === 'expire') {
      const now = Date.now
      const expires = view().connection.expires
      try {
        Date.now = () => expires
        await assert.rejects(act({ action: 'begin' }))
      } finally { Date.now = now }
      assert.equal(view().connection.status, 'expired')
      resume()
      await assert.rejects(act({ action: 'begin' }))
      assert.ok(!view().request)
      return
    }
    if (action === 'repin') {
      unpin(role)
      pin(role, file('peer'), identity.fingerprint)
      await assert.rejects(act({ action: 'begin' }))
      identity = loadIdentity(role)
      local.bind(identity.binding)
      resume()
      await assert.rejects(act({ action: 'begin' }))
      assert.throws(() => selectRelationship(local, identity, manager, id))
      assert.ok(!view().connection && !view().request && !view().offer)
      return
    }
    await act({ action, id: view().connection?.id })
    if (action === 'receive') {
      if (role === 'b') assert.ok(view().request?.size === 12 && !view().draft)
      else assert.equal(view().project.result.status, 'shared')
    }
    if (action === 'invitation') assert.ok(view().connection.status === 'pending' && !view().request)
    if (action === 'refresh') assert.ok(view().project.connection.status === 'connected' && !view().project.ask)
    if (action === 'evaluate') assert.ok(view().draft && view().result.status === 'pending')
    if (action === 'share') assert.equal(view().result.status, 'shared')
    if (action === 'contact') assert.equal(view().project.result.status, 'pending')
    assert.doesNotMatch(JSON.stringify(manager.listMessages(id)), markers)
  }
  process.on('message', async command => {
    try { process.send(await step(command) ?? { ok: true }) }
    catch (error) { process.send({ failed: location(error), quota: /rate_limited/.test(error.message) }) }
  })
}

if (mode === 'controller') await controller()
else {
  let leaked = false
  process.stdout.write = process.stderr.write = chunk => { leaked ||= markers.test(String(chunk)); return true }
  const reply = process.send.bind(process)
  process.send = value => reply(leaked ? { failed: ['private output'] } : value)
  try { await worker() } catch (error) {
    process.on('message', () => process.send({ failed: location(error) }))
  }
}
