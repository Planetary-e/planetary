import { connecting, establish, testMailConnection } from './connections.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { randomUUID } from 'node:crypto'
import { infer, inferenceScope } from '../src/inference.ts'
import { authorize, hour } from '../src/policy.ts'
import { advise, newAdvisor, organize } from '../src/workflow.ts'
import { incoming, type Collaboration } from '../src/transport.ts'
import type { Organizer } from '../src/contracts.ts'
import type { Message } from '../src/mail.ts'

test('inference is fixture scoped, independently granted, and never falls back', async () => {
  const route = { kind: 'openai', key: 'synthetic', model: 'test-model' } as const
  const scope = inferenceScope(route, 'garden')
  const grant = { ...scope, approved: true, expires: Date.now() + hour }
  let calls = 0
  const mock: typeof fetch = async (url, init) => {
    calls++
    assert.equal(String(url), 'https://api.openai.com/v1/responses')
    assert.equal(JSON.parse(String(init?.body)).store, false)
    return Response.json({ object: 'response', status: 'completed', model: 'test-model',
      output: [{ type: 'message', content: [{ type: 'output_text', text: 'Ask about access.' }] }] })
  }
  for (const invalid of [undefined, {...grant, approved: false}, {...grant, revoked: true},
    {...grant, expires: 0}, {...grant, owner: 'peer'}, {...grant, recipient: 'different'}]) {
    await assert.rejects(infer(route, 'garden', invalid, mock))
  }
  await assert.rejects(infer(route, 'workshop', grant, mock))
  await assert.rejects(infer({...route, model: 'changed'}, 'garden', grant, mock))
  for (const operation of ['retain', 'learn', 'relationship', 'execute', 'send']) {
    assert.throws(() => authorize(grant, {...scope, operation}, Date.now()))
  }
  assert.equal(calls, 0)
  assert.equal((await infer(route, 'garden', grant, mock)).text, 'Ask about access.')
  assert.equal(calls, 1)
  const local = {kind: 'ollama', port: 11434, model: 'test'} as const
  await assert.rejects(infer(local, 'garden', { ...grant, ...inferenceScope(local, 'garden') },
    async () => Response.json({}, {status: 503})), /No fallback/)
})

test('pending, declined, expired and withdrawn requests cannot disclose or teach', () => {
  for (const decision of ['decline','revoke','expire'] as const) {
    const b = newAdvisor()
    advise(b, {action:'publish',scope:'full'}, 0)
    const ask = { id: randomUUID(), offer: b.offer!.id, size: 12, district:'Riverside', expires: b.offer!.expires } as const
    const ref = establish(b)
    const exchange = {operation: 'exchange', ref, ask} as const
    incoming(b, exchange, 1)
    assert.throws(() => advise(b, { action: 'learn' }, 1))
    assert.throws(() => incoming(b, {...exchange, ask:{...ask,size:18}}, 2))
    assert.deepEqual(incoming(b, exchange, 2), {status:'pending'})
    if (decision === 'decline') advise(b,{action:'decline'}, 3)
    else {
      advise(b,{action:'evaluate'}, 3)
      advise(b,{action:'share'}, 3)
      if (decision === 'revoke') advise(b,{action:'revoke'}, 4)
    }
    const now = decision === 'expire' ? hour : 5
    const result = incoming(b, { operation:'receive', ref, id: ask.id }, now)
    assert.ok(result && !('finding' in result))
    assert.throws(() => advise(b,{action:'share'},now))
    assert.throws(() => advise(b,{action:'learn'},now))
    assert.equal(b.versions.length, 1)
  }
})

test('uncertain approved delivery is reconciled without duplicate send', async () => {
  const a: Organizer = { role:'a' }
  const b = newAdvisor()
  const peer: Collaboration = {
    connection: connecting(b),
    discoverCollaborators: async () => b.offer,
    exchangeTask: async (ref, ask) => { incoming(b, {operation:'exchange', ref, ask},1); return b.result! },
    receiveResult: async () => b.result!
  }
  const sent: Message[] = []
  const mail = { connection: testMailConnection, delivered: async (id:string) => sent.some(m => m.id === id),
    send: async (m: Message) => { sent.push(m); throw Error('Lost acknowledgement') },
    replies: async () => [] }
  const act = (command: Parameters<typeof organize>[1]) => organize(a, command, peer, mail, () => 1)
  advise(b,{action:'publish',scope:'full'},0)
  await act({action:'start',goal:'Repair workshop'})
  await act({action:'clarify', district:'Riverside', size:12})
  await act({action:'search'})
  establish(b, a)
  await act({action:'contact'})
  advise(b,{action:'evaluate'},1)
  advise(b,{action:'share'},1)
  await act({action:'refresh'})
  await act({action:'draft',time:'Thursday',channel:'email'})
  await act({action:'connectMail'})
  await act({action:'checkMail'})
  await assert.rejects(act({action:'send'}), /Lost acknowledgement/)
  await act({action:'send'})
  assert.equal(a.project?.sent,true)
  assert.equal(sent.length,1)
  await assert.rejects(act({action:'confirm'}))
  await act({action:'cancel'})
  await assert.rejects(act({action:'send'}))
})

test('lost contact acknowledgment and offline cancellation keep the task recoverable', async () => {
  const b = newAdvisor()
  advise(b, {action:'publish',scope:'full'}, 0)
  const a: Organizer = { role:'a', project: { id:randomUUID(), goal:'workshop', question:'where?',
    size:12, district:'Old Town', offer:b.offer } }
  establish(b, a)
  let online = false
  const peer: Collaboration = {
    connection: async (operation, ref) => {
      if (operation === 'close' && !online) throw Error('Offline')
      return connecting(b)(operation, ref)
    },
    discoverCollaborators: async () => b.offer,
    exchangeTask: async (ref, ask) => {
      incoming(b, {operation:'exchange', ref, ask}, 1)
      throw Error('Lost acknowledgment')
    },

    receiveResult: async () => b.result!
  }
  const act = (command: Parameters<typeof organize>[1]) => organize(a, command, peer,
    {connection: testMailConnection, send: async () => assert.fail(), delivered: async () => false, replies: async () => []}, () => 1)
  await assert.rejects(act({action:'contact'}))
  assert.equal(a.project?.contacting, true)
  assert.equal(b.result?.status,'pending')
  await act({action:'cancel'})
  await assert.rejects(act({action:'clear'}))
  online = true
  await act({action:'retryClose'})
  assert.equal(b.request, undefined)
  await act({action:'clear'})
  assert.equal(a.project, undefined)
})

test('revoke before draft or during delivery lookup prevents reuse', async () => {
  for (const stage of ['draft','lookup']) {
    const b = newAdvisor()
    advise(b,{action:'publish',scope:'full'},0)
    const a: Organizer = {role:'a',project:{ id:randomUUID(),goal:'workshop',question:'where?',
      district:'Old Town',size:10,offer:b.offer }}
    const peer: Collaboration = {
      connection: connecting(b),
      discoverCollaborators: async () => b.offer,
      exchangeTask: async (ref, ask) => { incoming(b,{operation:'exchange',ref,ask},1); return b.result! },
      receiveResult: async () => b.result!
    }
    const act = (command: Parameters<typeof organize>[1]) => organize(a, command, peer, {
      connection: testMailConnection, send: async () => assert.fail(), replies: async () => [],
      delivered: async () => { advise(b,{action:'revoke'},2); return false }
    }, () => 2)
    establish(b, a)
    await act({action:'contact'})
    advise(b,{action:'evaluate'},1)
    advise(b,{action:'share'},1)
    await act({action:'refresh'})
    if (stage === 'draft') advise(b,{action:'revoke'},2)
    await act({action:'draft',time:'Friday',channel:'email'})
    if (stage === 'lookup') {
      await act({action:'connectMail'})
      await act({action:'checkMail'})
      await act({action:'send'})
    }
    else assert.equal(a.project?.invitation,undefined)
    assert.equal(a.project?.result?.status,'withdrawn')
    assert.equal(a.project?.sent,undefined)
  }
})

test('a replaced or narrowed offer prevents sending group details and cannot accept a direct ask', async () => {
  const b = newAdvisor()
  advise(b, { action: 'publish', scope: 'full' }, 0)
  const id = randomUUID()
  const a: Organizer = { role: 'a', project: { id, goal: 'workshop', question: 'where?',
    size: 12, district: 'Old Town', offer: b.offer } }
  advise(b, { action: 'withdraw' }, 1)
  advise(b, { action: 'publish', scope: 'capacity' }, 2)
  assert.equal(incoming(b, { operation: 'discover' }, 3), null)
  const ref = { id: randomUUID(), offer: b.offer!.id, expires: b.offer!.expires }
  const ask = { id, offer: b.offer!.id, size: 12, district: 'Old Town', expires: hour } as const
  assert.deepEqual(incoming(b, { operation: 'exchange', ref, ask }, 3), { status: 'withdrawn' })
  assert.equal(b.request, undefined)
  await organize(a, { action: 'connect' }, {
    connection: connecting(b),
    discoverCollaborators: async () => b.offer,
    exchangeTask: async () => assert.fail('Unexpected disclosure'),
    receiveResult: async () => assert.fail()
  }, { connection: testMailConnection, send: async () => assert.fail(), delivered: async () => false, replies: async () => [] }, () => 3)
  assert.equal(a.project?.connection?.status, 'withdrawn')
})

test('retry reconciles an accepted request without sending group details twice', async () => {
  const b = newAdvisor()
  advise(b, { action: 'publish', scope: 'full' }, 0)
  const a: Organizer = { role: 'a', project: { id: randomUUID(), goal: 'workshop', question: 'where?',
    size: 12, district: 'Old Town', offer: b.offer } }
  establish(b, a)
  let sends = 0
  const peer: Collaboration = {
    connection: connecting(b),
    discoverCollaborators: async () => b.offer,
    exchangeTask: async (ref, ask) => {
      sends++
      incoming(b, { operation: 'exchange', ref, ask }, 1)
      throw Error('Lost acknowledgment')
    },
    receiveResult: async () => b.result!
  }
  const contact = () => organize(a, { action: 'contact' }, peer, {
    connection: testMailConnection, send: async () => assert.fail(), delivered: async () => false, replies: async () => []
  }, () => 2)
  await assert.rejects(contact, /Lost acknowledgment/)
  await contact()
  assert.equal(sends, 1)
  assert.equal(a.project?.result?.status, 'pending')
})
