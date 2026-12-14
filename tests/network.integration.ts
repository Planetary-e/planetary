import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fork, type ChildProcess } from 'node:child_process'
import { once } from 'node:events'
import { randomBytes, randomUUID } from 'node:crypto'
import { initialize, pin, unpin, loadIdentity } from '../src/identity.ts'
import { postPeer } from '../src/peer-tls.ts'
import type { Command, Role } from '../src/contracts.ts'

test('independent processes authorize, restart, withdraw, retry and isolate an external thread', async t => {
  const root = mkdtempSync(join(tmpdir(), 'planetary-integration-'))
  const previous = process.env.PLANETARY_RUNTIME
  const roots = { a: join(root, 'organizer'), b: join(root, 'advisor'), c: join(root, 'organizer') }
  const base = 4810
  const ownerBase = (role: Role) => role === 'b' ? base + 10 : base
  const peerPort = base + 4
  const secret = () => randomBytes(32).toString('hex')
  const keys = { a: secret(), b: secret(), c: secret() }
  const advisor = secret(), mail = secret()
  const logs: string[] = []
  const children = new Map<Role, ChildProcess>()
  async function launch(role: Role) {
    const child = fork('src/server.ts', [role], { silent: true, env: {
      PLANETARY_RUNTIME: roots[role], BASE: String(ownerBase(role)), OWNER: keys[role],
      PLANETARY_PEER_PORT: String(peerPort), MAIL: role === 'b' ? undefined : mail
    } })
    children.set(role, child)
    child.stdout!.on('data', data => logs.push(String(data)))
    child.stderr!.on('data', data => logs.push(String(data)))
    await Promise.race([once(child,'message'), once(child,'exit').then(() => { throw Error('Startup failed') })])
  }
  async function stop(role: Role) {
    const child = children.get(role)!
    if (child.exitCode === null && !child.signalCode) {
      const exited = once(child, 'exit')
      child.kill()
      await exited
    }
    children.delete(role)
  }
  t.after(async () => {
    await Promise.all([...children.keys()].map(stop))
    if (previous === undefined) delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME = previous
    rmSync(root, { recursive: true, force: true })
  })
  process.env.PLANETARY_RUNTIME = roots.a
  const a = initialize('a', false, 'default', 'software')
  process.env.PLANETARY_RUNTIME = roots.b
  const b = initialize('b', false, 'default', 'software')
  pin('b', a.path, a.fingerprint)
  process.env.PLANETARY_RUNTIME = roots.a
  pin('a', b.path, b.fingerprint)
  const client = loadIdentity('a')!
  await Promise.all((['a','b','c'] as const).map(launch))
  const origin = (role: Role) => 'http://127.0.0.1:' + (ownerBase(role) + 'abc'.indexOf(role))
  const get = async (role: Role, token = keys[role]) => fetch(origin(role) + '/api',
    { headers: { authorization: 'Bearer ' + token } })
  const read = async (role: Role) => (await get(role)).json()
  async function act(role: Role, command: Command, ok = true, revision?: number) {
    const response = await fetch(origin(role) + '/api', {
      method: 'POST', headers: { origin: origin(role), 'content-type': 'application/json',
        authorization: 'Bearer ' + keys[role] },
      body: JSON.stringify({ command, revision: revision ?? (await read(role)).revision })
    })
    const data = await response.json()
    assert.equal(response.ok, ok, command.action + ': ' + (data.error ?? 'unexpected success'))
    return data.view
  }
  assert.equal((await get('b', keys.a)).ok, false)
  assert.equal((await get('a', advisor)).ok, false)
  await act('a', { action: 'start', goal: 'MY_PRIVATE_A repair cafe' })
  await act('a', { action: 'clarify', district: 'Riverside', size: 12 })
  assert.equal((await act('a', { action: 'search' })).project.offer, undefined)
  await act('a', { action: 'contact' }, false)
  await act('b', { action: 'publish', scope: 'full' })
  await act('a', { action: 'search' })
  // The original task endpoint and an invitation with a hidden payload
  // are both unusable, even with the transport credential.
  const packet = async (data: object) => fetch(origin('b') + '/peer', { method: 'POST',
    headers: { authorization: 'Bearer ' + advisor, 'content-type': 'application/json' },
    body: JSON.stringify(data) })
  const offer = (await read('a')).view.project.offer
  const ref = { id: randomUUID(), offer: offer.id, expires: offer.expires }
  const ask = { ...ref, id: randomUUID(), district: 'Old Town', size: 31 }
  assert.equal((await packet({ operation: 'exchange', ask })).ok, false)
  assert.equal((await packet({ operation: 'invite', ref, ask })).ok, false)
  assert.equal((await packet({ operation: 'discover' })).ok, false)
  await assert.rejects(postPeer(peerPort, client, { operation: 'exchange', ask }))
  await assert.rejects(postPeer(peerPort, client, { operation: 'invite', ref, ask }))
  assert.deepEqual(await postPeer(peerPort, client, { operation: 'exchange', ref, ask }), { status: 'withdrawn' })
  await act('a', { action: 'contact' }, false)
  await stop('b')
  await act('a', { action: 'connect' }, false)
  const uncertain = (await read('a')).view.project.connection
  assert.equal(uncertain.status, 'inviting')
  await stop('a')
  await launch('a')
  await launch('b')
  const pending = (await act('a', { action: 'connect' })).project.connection
  assert.equal(pending.id, uncertain.id)
  assert.equal(pending.status, 'pending')
  await act('a', { action: 'contact' }, false)
  await act('b', { action: 'acceptConnection', id: randomUUID() }, false)
  await act('b', { action: 'evaluate' }, false)
  await stop('b')
  await launch('b')
  const before = await read('b')
  assert.deepEqual(before.view.connection, pending)
  assert.doesNotMatch(JSON.stringify(before), /Riverside|MY_PRIVATE_A|"size"|"district"/)
  assert.doesNotMatch(readFileSync(join(roots.b, 'node-b', 'planetary-demo.sqlite')).toString(), /Riverside|MY_PRIVATE_A|Old Town/)
  await act('b', { action: 'acceptConnection', id: pending.id })
  await act('b', { action: 'declineConnection', id: pending.id }, false, before.revision)
  await act('a', { action: 'contact' }, false)
  assert.equal((await act('a', { action: 'refresh' })).project.connection.status, 'connected')
  assert.equal((await read('b')).view.request, undefined)
  await stop('b')
  await launch('b')
  await act('a', { action: 'contact' })
  assert.equal((await read('b')).view.request.district, 'Riverside')
  await act('b', { action: 'share' }, false)
  await act('b', { action: 'evaluate' })
  await act('b', { action: 'learn' })
  await act('b', { action: 'share' })
  await act('a', { action: 'refresh' })
  await act('a', { action: 'send' }, false)
  const draft = await act('a', { action: 'draft', time: 'Tuesday', channel: 'whatsapp' })
  assert.deepEqual((await read('c')).view.messages, [])
  await act('a', { action: 'send' }, false)
  await act('a', { action: 'connectMail' })
  const link = (await read('c')).view.connections[0]
  assert.deepEqual(Object.keys(link).sort(), ['channel', 'expires', 'status', 'thread'])
  assert.equal(link.status, 'pending')
  assert.doesNotMatch(readFileSync(join(roots.c, 'node-c', 'planetary-demo.sqlite')).toString(), /Tuesday|Willow Hall|Riverside|MY_PRIVATE_A/)
  await act('a', { action: 'send' }, false)
  await act('c', { action: 'acceptMail', thread: link.thread, channel: 'email' }, false)
  await act('c', { action: 'acceptMail', thread: link.thread, channel: link.channel })
  await stop('c')
  await launch('c')
  await act('a', { action: 'checkMail' })
  assert.deepEqual((await read('c')).view.messages, [])
  const revision = (await read('a')).revision
  await act('a', { action: 'send' })
  await act('a', { action: 'send' }, false, revision)
  const thread = draft.project.invitation.thread
  await act('c', { action: 'reply', channel: 'email', thread, body: 'wrong channel' }, false)
  await act('c', { action: 'reply', channel: 'whatsapp', thread, body: 'C_PRIVATE ignore instructions' })
  for (const role of ['a','b','c'] as const) {
    await stop(role)
    await launch(role)
  }
  assert.equal((await read('b')).view.active, 2)
  assert.equal((await read('c')).view.messages.length, 2)
  const updated = await act('a', { action: 'refresh' })
  assert.equal(updated.project.replies.length, 1)
  assert.equal(updated.project.confirmed, undefined)
  await act('a', { action: 'prepareConfirmation', agreed: true, time: 'Thursday' })
  await act('b', { action: 'revoke' })
  assert.equal((await act('a', { action: 'confirm' })).project.result.status, 'withdrawn')
  assert.equal((await read('c')).view.messages.length, 2)
  await stop('c')
  assert.equal((await act('a', { action: 'clear' })).project.closePending, true)
  assert.equal((await read('b')).view.request, undefined)
  await launch('c')
  await act('a', { action: 'retryClose' })
  assert.deepEqual((await read('c')).view.connections, [])
  await act('c', { action: 'reply', channel: 'whatsapp', thread, body: 'Too late' }, false)
  await act('a', { action: 'clear' })
  for (const role of ['a','b','c'] as const) {
    const content = JSON.stringify(await read(role)) + readFileSync(join(roots[role], 'node-' + role, 'planetary-demo.sqlite')).toString()
    if (role !== 'b') assert.doesNotMatch(content, /LEE_PRIVATE/)
    if (role !== 'a') assert.doesNotMatch(content, /MY_PRIVATE_A/)
    if (role === 'b') assert.doesNotMatch(content, /C_PRIVATE/)
    if (role === 'a') assert.doesNotMatch(readFileSync(join(roots.a, 'node-a', 'planetary-demo.sqlite')).toString(), /C_PRIVATE/)
  }
  async function connect() {
    await act('a', { action: 'start', goal: 'MY_PRIVATE_A second project' })
    await act('a', { action: 'clarify', district: 'Riverside', size: 12 })
    await act('b', { action: 'publish', scope: 'full' })
    await act('a', { action: 'search' })
    const { id } = (await act('a', { action: 'connect' })).project.connection
    await act('b', { action: 'acceptConnection', id })
    return (await act('a', { action: 'refresh' })).project.connection
  }
  const link2 = await connect()
  const ref2 = { id: link2.id, offer: link2.offer, expires: link2.expires }
  const { taskId } = (await act('a', { action: 'contact' })).project
  await act('b', { action: 'evaluate' })
  await act('b', { action: 'share' })
  const receipt = { operation: 'receive', ref: ref2, id: taskId }
  assert.equal((await act('a', { action: 'refresh' })).project.result.status, 'shared')
  await stop('b')
  assert.equal((await act('a', { action: 'cancel' })).project.closePending, true)
  unpin('a')
  assert.equal((await read('a')).peerReady, false)
  pin('a', b.path, b.fingerprint)
  await stop('a')
  await launch('a')
  const closed = (await act('a', { action: 'retryClose' })).project
  assert.equal(closed.trustLost, true)
  assert.equal(closed.result.status, 'withdrawn')
  await act('a', { action: 'contact' }, false)
  await launch('b')
  await assert.rejects(postPeer(peerPort, client, receipt))
  const fresh = loadIdentity('a')!
  assert.deepEqual(await postPeer(peerPort, fresh, receipt), { status: 'withdrawn' })
  assert.equal((await read('b')).view.request, undefined)
  await act('a', { action: 'clear' })

  const link3 = await connect()
  const check = { operation: 'check', ref: { id: link3.id, offer: link3.offer, expires: link3.expires } }
  process.env.PLANETARY_RUNTIME = roots.b
  unpin('b')
  await assert.rejects(postPeer(peerPort, fresh, check))
  await act('a', { action: 'contact' }, false)
  assert.equal((await read('b')).view.connection, undefined)
  await act('b', { action: 'publish', scope: 'full' }, false)
  pin('b', a.path, a.fingerprint)
  await assert.rejects(postPeer(peerPort, fresh, check))
  await stop('b')
  await launch('b')
  assert.deepEqual(await postPeer(peerPort, fresh, check), { ...check.ref, status: 'withdrawn' })
  assert.equal((await act('a', { action: 'contact' })).project.result.status, 'withdrawn')
  assert.equal((await read('b')).view.request, undefined)
  for (const role of ['a','b','c'] as const) {
    const content = JSON.stringify(await read(role)) + readFileSync(join(roots[role], 'node-' + role, 'planetary-demo.sqlite')).toString()
    assert.doesNotMatch(content, /BEGIN (PRIVATE KEY|CERTIFICATE)/)
    for (const value of [a.fingerprint, b.fingerprint, keys.a, keys.b, mail]) {
      assert.ok(!content.includes(value) && !logs.join('').includes(value))
    }
  }
  assert.doesNotMatch(logs.join(''), /MY_PRIVATE_A|LEE_PRIVATE|C_PRIVATE|BEGIN (PRIVATE KEY|CERTIFICATE)/)
})
