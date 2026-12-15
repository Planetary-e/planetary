import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { postPeer } from '../src/peer-tls.ts'
import type { MemoryCommand, Notebook } from '../src/understanding.ts'
import { localPeers } from './local-peers.ts'

test('owner notes stay private to their selected workspace and survive restart', { timeout: 30_000 }, async t => {
  const { oak, north, on, en, logs } = await localPeers(t, 5300)
  const cases = [
    { node: oak, peer: 'north', sibling: 'south', otherOwner: north,
      marker: 'MEMORY_PRIVATE_OAK', kind: 'goal', text: 'I want to organize the mock archive MEMORY_PRIVATE_OAK' },
    { node: north, peer: 'oak', sibling: 'elm', otherOwner: oak,
      marker: 'MEMORY_PRIVATE_NORTH', kind: 'preference', text: 'I prefer working on the mock index MEMORY_PRIVATE_NORTH' },
  ] as const

  function privateNotesAbsent(value: unknown, channel: string) {
    const serialized = JSON.stringify(value)
    assert.ok(cases.every(c => !serialized.includes(c.marker)), `${channel} must exclude private notes`)
  }

  function request(node: typeof oak, peer: string | undefined, body: object,
    credentials: typeof oak | null = node, origin = new URL(node.url).origin) {
    return fetch(new URL('/api/memory', node.url), {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json',
        ...(peer ? { 'Planetary-Peer': peer } : {}),
        ...(credentials ? { authorization: 'Bearer ' + new URL(credentials.url).hash.slice(1) } : {}),
      },
      body: JSON.stringify(body),
    })
  }

  async function notebook(node: typeof oak, peer: string, scope: string, command: MemoryCommand = { action: 'read' },
    revision?: number): Promise<Notebook> {
    const response = await request(node, peer, { scope, command, revision })
    assert.ok(response.ok, `owner ${node.role} ${command.action} should succeed`)
    const book = await response.json() as Notebook & { peer: string, scope: string }
    assert.ok(book.peer === peer && book.scope === scope, 'response should identify the selected workspace')
    return book
  }

  async function rejected(pending: Promise<Response>, description: string) {
    const response = await pending
    assert.equal(response.ok, false, description)
    privateNotesAbsent(await response.text(), description)
  }

  function assertRemembered(book: Notebook, c: typeof cases[number], revision: number) {
    assert.equal(book.revision, revision)
    assert.equal(book.notes.length, 1)
    assert.ok(book.notes[0].kind === c.kind && book.notes[0].text === c.text && book.notes[0].source === 'confirmed',
      `owner ${c.node.role} should see exactly their approved note`)
  }

  function assertEmpty(book: Notebook) {
    assert.equal(book.revision, 0)
    assert.equal(book.notes.length, 0)
  }

  const snapshots = await Promise.all(cases.map(async c => {
    const { scope } = await c.node.read(c.peer)
    const { scope: siblingScope } = await c.node.read(c.sibling)
    const initial = await notebook(c.node, c.peer, scope)
    assertEmpty(initial)
    const command = { action: 'remember', kind: c.kind, text: c.text, hours: 24, approved: true } as const
    const revision = initial.revision + 1
    await rejected(request(c.node, c.peer, { scope, revision: initial.revision, command: { ...command, approved: false } }),
      'saving requires explicit approval')
    const saved = await notebook(c.node, c.peer, scope, command, initial.revision)
    assertRemembered(saved, c, revision)
    const folder = join(c.node.dir, 'node-' + c.node.role, 'peer-' + c.peer)
    for (const file of ['planetary-demo.sqlite', 'memory-key.json']) {
      assert.ok(!readFileSync(join(folder, file)).includes(c.marker))
    }
    for (const action of ['compare','privatePlan']) {
      const command = { action, text:'Private question', approved:true, ids:[saved.notes[0].id] }
      await rejected(request(c.node, c.peer, { scope, revision, command:{ ...command, approved:false } }), 'no consent')
      await rejected(request(c.node, c.peer, { scope, revision, command }, c.otherOwner), 'wrong owner')
      await rejected(request(c.node, c.sibling, { scope:siblingScope, revision:0, command }), 'foreign note')
    }
    return { ...c, scope, siblingScope, revision, initialRevision: initial.revision }
  }))

  const discover = { operation: 'discover' }
  const published = await north.act('oak', { action: 'publish', scope: 'full' })
  const found = await postPeer(on.port, on.client, discover) as { id: string }
  assert.ok(found?.id === published.offer.id, 'discovery should return the approved offer')
  privateNotesAbsent(found, 'peer discovery')
  assert.equal(await postPeer(en.port, en.client, discover), null)

  for (const c of snapshots) {
    const read = { scope: c.scope, command: { action: 'read' } }
    const otherScope = snapshots.find(s => s.node === c.otherOwner)!.scope
    const write = { scope: c.scope, revision: c.revision,
      command: { action: 'remember', kind: 'need', text: 'I need a mock storage folder', hours: 24, approved: true } }
    assertEmpty(await notebook(c.node, c.sibling, c.siblingScope))
    privateNotesAbsent(await c.node.read(c.peer), 'ordinary owner session')
    privateNotesAbsent(await c.node.read(c.sibling), 'ordinary sibling session')
    await rejected(request(c.node, c.peer, read, null), 'missing owner token')
    await rejected(request(c.node, c.peer, read, c.otherOwner), 'other owner token')
    await rejected(request(c.node, c.peer, read, c.node, 'http://127.0.0.1:1'), 'wrong origin')
    await rejected(request(c.node, undefined, read), 'missing peer selection')
    await rejected(request(c.node, c.peer, { command: read.command }), 'missing scope on read')
    const { scope: _scope, ...unscopedWrite } = write
    await rejected(request(c.node, c.peer, unscopedWrite), 'missing scope on write')
    await rejected(request(c.node, c.peer, { ...write, scope: c.siblingScope }), 'sibling workspace scope on write')
    await rejected(request(c.node, c.peer, { ...write, scope: otherScope }), 'other role scope on write')
    await rejected(request(c.node, c.peer, { ...write, revision: c.initialRevision }), 'stale revision on write')
  }

  await Promise.all(cases.map(c => c.node.stop()))
  await Promise.all(cases.map(c => c.node.launch()))

  for (const c of snapshots) {
    const { scope } = await c.node.read(c.peer)
    const { scope: siblingScope } = await c.node.read(c.sibling)
    assert.notEqual(scope, c.scope)
    const write = { scope, revision: c.revision,
      command: { action: 'remember', kind: 'need', text: 'I need a mock shelf label', hours: 24, approved: true } }
    await rejected(request(c.node, c.peer, { ...write, scope: c.scope }), 'pre-restart scope on write')
    await rejected(request(c.node, c.peer, { ...write, revision: c.initialRevision }), 'pre-write revision after restart')
    assertRemembered(await notebook(c.node, c.peer, scope), c, c.revision)
    assertEmpty(await notebook(c.node, c.sibling, siblingScope))
    privateNotesAbsent(await c.node.read(c.peer), 'ordinary owner session after restart')
  }
  await Promise.all(cases.map(c => c.node.stop()))
  privateNotesAbsent(logs.join(''), 'process logs')
})
