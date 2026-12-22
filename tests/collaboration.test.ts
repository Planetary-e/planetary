import './seven-scale.cases.ts'
import './seven-routed.cases.ts'
import './seven-edge.cases.ts'
import './seven-paired.cases.ts'
import './seven-review.cases.ts'
import './seven-match.cases.ts'
import './seven-context.cases.ts'
import './seven-introduction.cases.ts'
import './seven-referral.cases.ts'
import './seven-confirmation.cases.ts'
import './seven-source.cases.ts'
import './seven-method.cases.ts'
import './seven-grade.cases.ts'
import './seven-controls.cases.ts'
import './objective-adaptive.cases.ts'
import './objective-procedure.cases.ts'
import './objective-grounding.cases.ts'
import './objective-review.cases.ts'
import './objective-independent.cases.ts'
import './objective-learning.cases.ts'
import './objective-reasoning.cases.ts'
import './objective-workspace.cases.ts'
import './tool-personal.cases.ts'
import './tool-advice.cases.ts'
import './tool-dialogue.cases.ts'
import './tool-routing.cases.ts'
import './tool-discovery.cases.ts'
import './tool-library.cases.ts'
import './target-evolution.cases.ts'
import './cross.cases.ts'
import './evolver.cases.ts'
import './preparation.cases.ts'
import './prospective.cases.ts'
import './evolution.cases.ts'
import './guidance.cases.ts'
import './outcome-learning.cases.ts'
import './verified-checks.cases.ts'
import './wording.cases.ts'
import './evidence.cases.ts'
import './quote.cases.ts'
import './project-link.cases.ts'
import './first-owner.cases.ts'
import './method.cases.ts'
import './alpha-two.cases.ts'
import './shared-goal.cases.ts'
import { gemmaId } from '../src/effort.ts'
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

test('legacy Qwen approvals retain manual text and cannot be replayed as Gemma grants',()=>{
  const {a,b,deliver,nonce,now}=pair()
  deliver('a',{action:'inviteWork',history:false})
  deliver('b',{action:'decideWork',accept:true,history:false})
  const ask=deliver('a',{action:'askWork',text:'Choose a color',model:true})
  assert('request' in ask && ask.request.model===gemmaId)
  Object.assign(b.request!,{model:true})
  assert.throws(()=>inputs(b,'b','contribute',now))
  decide(b,'b',{action:'replyWork',text:'blue',source:'sample',team:true,model:true},now)
  const response=projectMessage(b,'b','result',nonce,now)
  assert('response' in response && response.response?.model===gemmaId)
  const legacy={...response,response:{...response.response,model:true}}
  assert.throws(()=>applyMessage(a,'a',{...legacy,response:{...legacy.response,model:'other'}},now))
  applyMessage(a,'a',legacy,now)
  assert.deepEqual(a.response,{text:'blue',source:'sample',model:false})
  assert.throws(()=>inputs(a,'a','combine',now))
  Object.assign(b.response!,{model:true})
  const retry=projectMessage(b,'b','result',nonce,now)
  assert('response' in retry)
  assert.deepEqual(retry.response,a.response)
})

test('independent checks redact the peer answer and require explicit choices', () => {
  const { a, now, deliver } = pair()
  deliver('a', { action: 'inviteWork', history: false })
  deliver('b', { action: 'decideWork', accept: true, history: false })
  deliver('a', { action: 'askWork', text: 'Which pass?', model: true })
  deliver('b', { action: 'replyWork', text: 'B,C', source: 'Private handoff', model: false })
  assert.throws(() => inputs(a,'a','check',now))
  a.response!.model = gemmaId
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

test('corrections are explicit, atomic, encrypted, peer-bound and cannot extend retention or revive a predecessor',()=>{
  const db=new DatabaseSync(':memory:'),key=randomBytes(32)
  try {
    const store=experience(db,()=>key,'original'),other=experience(db,()=>key,'other')
    const info={approved:true as const,text:'PRIVATE updated',reason:'Changed conditions'}
    const old=store.learn({...info,type:'relationship',outcome:'accepted',text:'PRIVATE obsolete'},true,100)
    const separate=store.learn({...info,type:'relationship',outcome:'accepted',text:'unrelated'},true,101)
    assert.throws(()=>other.replace(old.id,info,true,102))
    assert.throws(()=>other.withdraw(old.id,102))
    assert.throws(()=>other.forget(old.id))
    assert.throws(()=>store.replace(old.id,info,false,102))
    assert.throws(()=>store.replace(old.id,{...info,text:''},true,102))
    db.exec("CREATE TRIGGER stop_revision BEFORE UPDATE ON lessons BEGIN SELECT RAISE(ABORT,'test rollback'); END")
    assert.throws(()=>store.replace(old.id,info,true,102),/rollback/)
    db.exec('DROP TRIGGER stop_revision')
    assert.deepEqual(store.list(102),[separate,old])
    const next=store.replace(old.id,info,true,103)
    assert.equal(next.expires,old.expires)
    assert.equal(next.replaces,old.id)
    assert.equal(next.type,old.type)
    assert.throws(()=>store.replace(old.id,info,true,104))
    assert.throws(()=>selectLessons(store.versions(104),[old.id],true,104),/changed or expired/)
    assert.equal(selectLessons(store.list(104),[next.id],true,104).relationship,info.text)
    assert.throws(()=>selectLessons(store.list(104),[next.id],false,104))
    const third=store.replace(next.id,{...info,text:'PRIVATE final'},true,105)
    assert.equal(third.lineage,old.id)
    store.forget(next.id)
    const reopened=experience(db,()=>key,'original')
    assert.deepEqual(reopened.list(106),[third,separate])
    reopened.withdraw(third.id,107)
    assert.throws(()=>reopened.replace(third.id,info,true,108))
    assert.deepEqual(reopened.list(109),[separate])
    assert.equal(reopened.versions(109).find(v=>v.id===old.id)?.replacedBy,next.id)
    for(const row of db.prepare('SELECT sealed FROM lessons').all()){
      const bytes=Buffer.from(row.sealed as Uint8Array)
      for(const token of ['PRIVATE',next.id,old.id,'replacedBy','withdrawn'])assert(!bytes.includes(token))
    }
    reopened.forget(third.id)
    assert.deepEqual(reopened.list(110),[separate])
    assert.deepEqual(reopened.versions(old.expires),[separate])
  } finally {db.close()}
})

test('work API rejects stale draft dependencies and discards an in-flight correction race',async()=>{
  const db=new DatabaseSync(':memory:'),key=randomBytes(32)
  try{
    const {b,deliver}=pair()
    deliver('a',{action:'inviteWork',history:true})
    deliver('b',{action:'decideWork',accept:true,history:true})
    deliver('a',{action:'askWork',text:'Which plan?',model:true})
    const store=experience(db,()=>key,'one')
    const old=store.learn({approved:true,type:'relationship',text:'Original terms',reason:'Initial',outcome:'accepted'},true,Date.now())
    let calls=0
    const agent=workAgent('b',db,'one',()=>key,()=>({work:b,revision:1}),()=>({revision:0,notes:[]}),()=>true,
      async()=>({closed:false,async close(){},async choose(){
        calls++
        store.replace(old.id,{approved:true,text:'Corrected terms',reason:'Changed'},true,Date.now())
        return JSON.stringify({proposal:'Stale',evidence:'Earlier terms',question:'None'})
      }}))
    const run=(cmd:object)=>agent(cmd,1,AbortSignal.timeout(1000))
    const reason={action:'reason',approved:true,book:0,task:'contribute',ids:[],lessons:[old.id],options:false}
    const check={action:'checkLessons',lessons:[old.id]}
    assert.deepEqual(await run(check),{valid:true})
    await assert.rejects(run(reason),/changed or expired/)
    await assert.rejects(run(check),/changed or expired/)
    await assert.rejects(run(reason),/changed or expired/)
    assert.equal(calls,1)
    const id=store.list(Date.now())[0].id
    const edit={action:'replaceLesson',type:'relationship',approved:true,id,text:'New terms',reason:'Review'}
    for(const bad of [{approved:false},{type:'method'},{expires:Date.now()+1},{id:old.id}])
      await assert.rejects(run({...edit,...bad}))
    await run(edit)
    const fresh=store.list(Date.now())[0].id
    const use={...check,lessons:[fresh]}
    await run(use)
    b.mutual=false
    await assert.rejects(run(use))
    await assert.rejects(run({...edit,id:fresh}))
    await run({action:'withdrawLesson',approved:true,id:fresh})
    b.mutual=true
    await assert.rejects(run(use))
    assert.equal(store.list(Date.now()).length,0)
  }finally{db.close()}
})

test('lesson review is private, requires the unchanged owner choice and never picks between competing rules',async t=>{
  const db=new DatabaseSync(':memory:'),key=randomBytes(32)
  try{
    const {b,deliver}=pair()
    deliver('a',{action:'inviteWork',history:true})
    deliver('b',{action:'decideWork',accept:true,history:true})
    deliver('a',{action:'askWork',text:'Stock check?',model:false})
    deliver('b',{action:'replyWork',text:'Confirmed',source:'Stock sheet',model:false})
    const store=experience(db,()=>key,'original'),now=Date.now()
    const prior={approved:true as const,type:'relationship' as const,outcome:'accepted' as const,
      text:'Hold 4 boxes',reason:'PRIVATE source'}
    const first=store.learn(prior,true,now)
    const second=store.learn({...prior,text:'Hold 5 boxes'},true,now)
    const method=store.learn({...prior,type:'method'},true,now)
    const gone=store.learn({...prior,text:'Hold 1 boxes'},true,now)
    store.withdraw(gone.id,now)
    experience(db,()=>key,'other').learn({...prior,text:'Hold 8 boxes'},true,now)
    let ready=true
    const make=()=>workAgent('b',db,'original',()=>key,()=>({work:b,revision:1}),
      ()=>({notes:[],revision:0}),()=>ready,async()=>{throw Error('Unexpected inference')})
    const agent=make()
    const draft={...prior,action:'learnLesson',text:'Hold 6 boxes',reason:'Count changed',review:true}
    const run=(cmd:object)=>agent(cmd,1,AbortSignal.timeout(1000))
    const preview=await run(draft)
    assert('question' in preview&&preview.question&&typeof preview.question==='object')
    const {token,candidates}=preview.question
    assert.deepEqual(candidates.map(c=>c.id),[second.id,first.id])
    assert(!JSON.stringify(preview).includes('PRIVATE'))
    assert.deepEqual(store.list(Date.now()),[method,second,first])
    const confirm={...draft,review:{token,choice:first.id}}
    for(const bad of [{approved:false},{reason:'Changed'},{text:'Hold 7 boxes'},{type:'method'},{outcome:'rejected'},
      {review:{token,choice:method.id}},{review:{token:'invalid',choice:first.id}},{review:{token,choice:gone.id}}])
      await assert.rejects(run({...confirm,...bad}))
    await assert.rejects(make()(confirm,1,AbortSignal.timeout(1000)))
    ready=false
    await assert.rejects(run(draft))
    await assert.rejects(run(confirm))
    ready=true
    b.mutual=false
    await assert.rejects(run(confirm))
    b.mutual=true
    await run(confirm)
    const [fresh,...others]=store.list(Date.now())
    assert.equal(fresh.replaces,first.id)
    assert.equal(fresh.expires,first.expires)
    assert.equal(fresh.text,draft.text)
    assert.deepEqual(others,[method,second])
    await assert.rejects(run(confirm))
    const next={...draft,text:'Hold 7 boxes'}
    const again=await run(next)
    assert('question' in again&&again.question&&typeof again.question==='object')
    const keep={...next,review:{token:again.question.token,choice:'separate'}}
    store.withdraw(second.id,Date.now())
    await assert.rejects(run(keep))
    const latest=await run(next)
    assert('question' in latest&&latest.question&&typeof latest.question==='object')
    await run({...next,review:{token:latest.question.token,choice:'separate'}})
    assert.deepEqual(store.list(Date.now()).map(l=>l.text),[next.text,fresh.text,method.text])
    const final=await run(draft)
    assert('question' in final&&final.question&&typeof final.question==='object')
    t.mock.method(Date,'now',()=>fresh.expires)
    await assert.rejects(run({...draft,review:{token:final.question.token,choice:fresh.id}}))
    assert(!store.list(Date.now()).some(v=>v.id===fresh.id))
  }finally{db.close()}
})
