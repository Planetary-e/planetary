import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { loadIdentity } from '../src/identity.ts'
import { peerListener } from '../src/peer-tls.ts'
import { workspace } from '../src/workspace.ts'
import { localPeers } from './local-peers.ts'

test('a busy listener leaves owner controls available and dropped TLS receipts never repeat a task', async t => {
  const { oak, north, on } = await localPeers(t, 5600, true)
  const publish = { action: 'publish', scope: 'full' } as const
  await north.act('oak', publish)
  await oak.act('north', { action: 'start', goal: 'synthetic community visit' })
  await oak.act('north', { action: 'clarify', district: 'Riverside', size: 12 })
  await oak.act('north', { action: 'search' })
  const { id } = (await oak.act('north', { action: 'connect' })).project.connection
  await north.act('oak', { action: 'acceptConnection', id })
  await oak.act('north', { action: 'refresh' })
  await north.stop()

  const busy = createServer(socket => socket.destroy())
  t.after(() => { if (busy.listening) busy.close() })
  busy.listen(on.port, '127.0.0.1')
  await once(busy, 'listening')
  await north.launch()
  const offline = await north.read('oak')
  assert.equal(offline.routeOffline, true)
  assert.equal(offline.view.connection.id, id)
  assert.equal((await north.read('elm')).routeOffline, false)
  await north.act('elm', publish)
  await oak.act('north', { action: 'contact' }, false)
  await north.stop()
  await new Promise<void>(resolve => busy.close(() => resolve()))

  // Resume the same synthetic adviser store and use the production dispatcher.
  // Destroy each selected response only after its transaction has committed.
  north.home()
  const identity = loadIdentity('b', 'oak')!
  const service = await workspace('b', 'oak', true, 5620, on.port, identity)
  const operations: string[] = []
  const drop = new Set(['exchange', 'close'])
  const listener = peerListener(identity, async (req, res) => {
    const chunks: Buffer[] = []
    for await (const chunk of req) chunks.push(chunk)
    const body = JSON.parse(Buffer.concat(chunks).toString())
    const result = await service.dispatch('/peer', 'POST', body, req)
    operations.push(body.operation)
    if (drop.delete(body.operation)) return res.destroy()
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(result))
  })
  t.after(() => { listener.close() })
  listener.listen(on.port, '127.0.0.1')
  await once(listener, 'listening')
  await oak.act('north', { action: 'contact' }, false)
  const pending = (await oak.read('north')).view.project
  assert.ok(pending.contacting && pending.taskId && !pending.ask)
  await oak.stop()
  await oak.launch()
  const delivered = (await oak.act('north', { action: 'contact' })).project
  assert.equal(delivered.ask.id, pending.taskId)
  assert.deepEqual(operations, ['check', 'exchange', 'check', 'receive'])
  const canceled = (await oak.act('north', { action: 'cancel' })).project
  assert.ok(canceled.canceled && canceled.closePending)
  await oak.act('north', { action: 'contact' }, false)
  const closed = (await oak.act('north', { action: 'retryClose' })).project
  assert.equal(closed.closePending, undefined)
  assert.equal(closed.connection.status, 'withdrawn')
  assert.deepEqual(operations.slice(4), ['close', 'close'])
})
