import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { applyMessage, begin, decide, inputs, projectMessage, type WorkCommand } from '../src/collaboration.ts'
import { experience, selectLessons } from '../src/experience.ts'
import { human, workAgent } from '../src/work-api.ts'
import { prompt } from '../src/reason.ts'
import { labels, overlap } from '../src/choices.ts'
import { draw, followup, transfer } from '../scripts/transfer-bank.ts'

function pair() {
  const now = Date.now()
  const a = begin('a', { action: 'objective', objective: 'Private goal', criteria: 'Private success test' }, now)
  const b = begin('b', { action: 'offerWork', text: 'I can compare sample records', model: false }, now)
  const nonce = randomUUID()
  const deliver = (side: 'a' | 'b', cmd: WorkCommand) => {
    const [from, to] = side === 'a' ? [a,b] : [b,a]
    const kind = decide(from, side, cmd, now)!
    const message = projectMessage(from, side, kind, nonce, now)
    applyMessage(to, side === 'a' ? 'b' : 'a', message, now)
    return message
  }
  applyMessage(a,'a',projectMessage(b,'b','offer',nonce,now),now)
  return { now, a, b, deliver, nonce }
}

test('free text uses one scoped invitation, task, contribution and owner verdict', () => {
  const { a, b, now, deliver, nonce } = pair()
  assert.throws(() => inputs(a,'a','assess',now))
  const ask = { action: 'askWork', text: 'Which samples passed the check?', model: false } as const
  assert.throws(() => decide(a,'a',ask,now))
  const invitation = deliver('a', { action: 'inviteWork', history: true })
  assert(!JSON.stringify(invitation).includes('Private'))
  assert(!b.request)
  assert.throws(() => decide(a,'a',ask,now))
  deliver('b', { action: 'decideWork', accept: true, history: false })
  assert(!a.mutual && !b.mutual)
  const message = deliver('a',ask)
  assert(!JSON.stringify(message).includes('Private'))
  assert.throws(() => applyMessage(b,'b',message,now))
  assert.throws(() => inputs(b,'b','contribute',now))
  assert.throws(() => decide(a,'a',ask,now))
  decide(b,'b',{ action: 'replyWork', text: 'Sample C', source: 'Inspection log', model: false },now)
  const answer = projectMessage(b,'b','result',nonce,now)
  for (const extra of [{ task: randomUUID() }, { invitation: randomUUID() }, { peer: 'extra' }]) {
    assert.throws(() => applyMessage(a,'a',{ ...answer, ...extra }, now))
  }
  assert.throws(() => applyMessage(a,'a',answer,a.expires))
  applyMessage(a,'a',answer,now)
  assert.throws(() => inputs(a,'a','combine',now))
  decide(a,'a',{ action: 'reviewWork', accept: false, reason: 'Missing details' },now)
  assert(!b.review)
  assert.equal(a.outcome, 'rejected')
  assert.throws(() => applyMessage(a,'a',answer,now))
})

test('inference consent is per disclosure and never grants another action', () => {
  const { a, b, now, deliver } = pair()
  deliver('a', { action: 'inviteWork', history: true })
  deliver('b', { action: 'decideWork', accept: true, history: true })
  deliver('a', { action: 'askWork', text: 'Check the color', model: true })
  assert.deepEqual(inputs(b,'b','contribute',now), { objective: 'Check the color', knowledge: [] })
  assert.equal(b.response, undefined)
  deliver('b',{ action: 'replyWork', text: 'blue', source: 'swatch', model: true })
  assert.equal(inputs(a,'a','combine',now).contribution, 'blue Evidence: swatch')
  assert(a.mutual && b.mutual)
  assert(!a.outcome)
  a.closed = 'withdrawn'
  assert.throws(() => inputs(a,'a','combine',now))
  assert.throws(() => inputs(b,'b','contribute',b.expires))
})

test('independent checks redact the peer answer and require explicit choices', () => {
  const { a, now, deliver } = pair()
  deliver('a', { action: 'inviteWork', history: false })
  deliver('b', { action: 'decideWork', accept: true, history: false })
  deliver('a', { action: 'askWork', text: 'Which pass?', model: true })
  deliver('b', { action: 'replyWork', text: 'B,C', source: 'Private handoff', model: false })
  assert.throws(() => inputs(a,'a','check',now))
  a.response!.model = true
  assert.deepEqual(inputs(a,'a','check',now), { objective: 'Which pass?', knowledge: [] })
  assert.deepEqual(overlap('A,B','B,C'), ['B'])
  assert.deepEqual(overlap('A,C','C, A'), ['A','C'])
  assert.deepEqual(overlap('B','X'), [])
  for (const invalid of ['A,A','B,X','Do not use C', 'X,A','']) {
    assert.equal(labels(invalid), undefined)
    a.response!.text = invalid
    assert.throws(() => inputs(a,'a','check',now))
  }
})

test('practice is encrypted, versioned, reversible, expiring and scoped to the original pairing', () => {
  const db = new DatabaseSync(':memory:'), key = randomBytes(32)
  const h = experience(db, () => key, 'original')
  const review = { approved: true, type: 'method', text: 'PRIVATE METHOD', reason: 'Conflict found', outcome: 'rejected' } as const
  const old = h.learn(review, false, 1)
  const latest = h.learn({ ...review, text: 'Check both constraints' },false,2)
  assert.throws(() => h.learn({ ...review, type: 'relationship' }, false, 3))
  const joint = h.learn({ ...review, type: 'relationship', text: 'Use label order' }, true, 4)
  assert.throws(() => selectLessons(h.list(5), [joint.id], false, 5))
  assert.throws(() => selectLessons(h.list(5), [old.id,latest.id], true,5))
  const reused = selectLessons(h.list(5), [old.id,joint.id], true, 5)
  assert.equal(reused.method, old.text)
  assert.equal(reused.relationship, joint.text)
  assert(!JSON.stringify(prompt('plan', { objective: 'Compare', knowledge: [], ...reused })).includes(review.reason))
  assert.equal(experience(db, () => key, 'new').list(5).length,2)
  assert.throws(() => experience(db, () => randomBytes(32), 'original').list(5))
  for (const row of db.prepare('SELECT sealed FROM lessons').all()) {
    assert(!Buffer.from(row.sealed as Uint8Array).includes('PRIVATE METHOD'))
  }
  h.forget(joint.id)
  assert.throws(() => selectLessons(h.list(6), [joint.id], true, 6))
  assert.equal(h.list(latest.expires).length, 0)
  assert.equal(h.list(7).length, 0)
  db.close()
})

test('stale selection, pause, revoked approval and foreign IDs stop before local inference', async () => {
  const { a } = pair()
  const db = new DatabaseSync(':memory:')
  const id = randomUUID(), now = Date.now()
  const agent = workAgent('a', db, 'one', () => randomBytes(32), () => ({ work: a, revision: 1 }),
    () => ({ revision: 5, notes: [{ id, text: 'test', kind: 'knowledge', source: 'confirmed', paused: true,
      created: now, updated: now, expires: now + 1000 }] }), () => true)
  const cmd = { action: 'reason', approved: true, book: 5, task: 'plan', ids: [id], lessons: [], options: false }
  for (const changes of [{}, { approved: false }, { ids: [randomUUID()] }, { book: 4 }, { ids: [], extra: 'unexpected' }]) {
    await assert.rejects(agent({ ...cmd, ...changes }, 1, AbortSignal.timeout(100)))
  }
  await assert.rejects(agent(cmd, 0, AbortSignal.timeout(100)))
  db.close()
})

test('relevance checks inherit the sender grant, even with owner-selected knowledge', async () => {
  const { b, now, deliver } = pair()
  deliver('a', { action: 'inviteWork', history: false })
  deliver('b', { action: 'decideWork', accept: true, history: false })
  deliver('a', { action: 'askWork', text: 'Read this manually only', model: false })
  const db = new DatabaseSync(':memory:')
  const agent = workAgent('b', db, 'one', () => randomBytes(32), () => ({ work: b, revision: 1 }),
    () => { throw Error('Should never read notebook') }, () => true)
  const cmd = { action: 'workRelevance', approved: true, book: 0, ids: [randomUUID()], task: 'contribute',
    lessons: [], options: false }
  await assert.rejects(agent(cmd,1,AbortSignal.timeout(100)), /unavailable at this step/)
  assert.throws(() => inputs(b,'b','contribute',now))
  db.close()
})

test('no two-step review can read a note before a contributor authorizes model use', async () => {
  const { a, deliver } = pair()
  deliver('a', { action:'inviteWork', history:true })
  deliver('b', { action:'decideWork', accept:true, history:true })
  deliver('a', { action:'askWork', text:'Any advice?', model:true })
  deliver('b', { action:'replyWork', text:'For you only', source:'Diary', model:false })
  const db = new DatabaseSync(':memory:')
  const agent = workAgent('a', db, 'one', () => randomBytes(32), () => ({ work:a,revision:1 }),
    () => { throw Error('Should never read notebook') }, () => true)
  for (const task of ['synthesize','reconcilePeer','reconcileLocal']) {
    const cmd = { action:'reason', task, approved:true, book:0, ids:[], lessons:[], options:false }
    await assert.rejects(agent(cmd,1,AbortSignal.timeout(100),async () => {}),/unavailable at this step/)
  }
  db.close()
})

test('human mail stays separate, blocks premature release and reconciles a lost receipt', async () => {
  const w = begin('a', { action: 'objective', objective: 'Hidden goal', criteria: 'Private' }, Date.now())
  let consent = false, delivered = false, sends = 0
  const mail = {
    connection: async (operation, ref) => ({ ...ref, status: operation === 'close' ? 'withdrawn' : consent ? 'connected' : 'pending' }),
    delivered: async () => delivered,
    send: async message => {
      assert.equal(message.body, 'Check this please')
      sends++
      delivered = true
      throw Error('Interrupted after delivery')
    },
    replies: async () => []
  } as Parameters<typeof human>[2]
  const act = (cmd: WorkCommand) => human(w,cmd,mail,() => {})
  await act({ action: 'inviteHuman', body: 'Check this please' })
  await assert.rejects(act({ action: 'sendHuman' }))
  assert.equal(sends,0)
  assert.throws(() => inputs(w,'a','plan',Date.now()))
  assert.throws(() => projectMessage(w,'a','hello',randomUUID(),Date.now()))
  consent = true
  await assert.rejects(act({ action: 'sendHuman' }), /Interrupted/)
  await assert.rejects(act({ action: 'sendHuman' }))
  await act({ action: 'receiptHuman' })
  assert(w.human?.sent)
  await assert.rejects(act({ action: 'sendHuman' }))
  assert.equal(sends,1)
  await act({ action: 'closeHuman' })
  assert(!w.human && w.closed)
})

test('the frozen study includes unsatisfiable and solvable tasks across every domain', () => {
  for (const [seed, generator, expected] of [
    ['74b8a4378b410793c385bc16d6071536', draw, 24], ['6c2f8fe6e03256ea8543cbf53e3be3e3', followup, 30],
    ['d721d794b2f892bac5030aa8191aa4a8', transfer, 30]
  ] as const) {
    const bank = generator(seed)
    assert.equal(new Set(bank.map(({objective,a,b}) => objective+a+b)).size,expected)
    assert.equal(new Set(bank.map(row => row.domain)).size,3)
    for (const domain of new Set(bank.map(row => row.domain))) {
      assert(bank.some(row => row.domain === domain && row.answer === 'X'))
      assert(bank.some(row => row.domain === domain && row.answer !== 'X'))
    }
  }
})
