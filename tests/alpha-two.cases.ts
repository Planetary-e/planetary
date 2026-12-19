import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { randomBytes, randomUUID } from 'node:crypto'
import { privatePreparation,reviewerNote,reviewOffer } from '../src/alpha-two.ts'
import { sharedGoal } from '../src/shared-goal.ts'
import type { Work } from '../src/collaboration.ts'

function sample():Work{
  return {id:randomUUID(),expires:1100,shared:true,requestedHistory:true,mutual:true,decision:'accepted'}
}
test('Alpha 2 grants only private preparation and never expands a time-limited offer',()=>{
  const cmd={action:'offerReview',minutes:10,approved:true,wording:'I check the schedule.'} as const
  assert.equal(reviewOffer(cmd,1000000,100).until,600100)
  assert.equal(reviewOffer(cmd,1100,100).until,1100)
  assert.throws(()=>reviewOffer({...cmd,minutes:60},1100,100))
  assert.throws(()=>reviewOffer(cmd,1100,1100))
  assert.throws(()=>reviewOffer({...cmd,model:true} as typeof cmd,1100,100))
  assert.throws(()=>reviewOffer({...cmd,approved:false} as unknown as typeof cmd,1100,100))
  for(const action of ['read','copySkill','privatePlan','remember','delegate']){
    assert(privatePreparation(action,undefined,1100,100))
    assert(!privatePreparation(action,undefined,1100,1100))
    assert(!privatePreparation(action,sample(),1100,100))
    assert(!privatePreparation(action,{...sample(),closed:'withdrawn'},1100,100))
  }
  for(const action of ['learnLesson','history','overnight','reason','workRelevance','sendResult','askVenue'])
    assert(!privatePreparation(action,undefined,1100,100))
})

test('Alpha 2 role history is optional and remains unavailable to the previous proposal protocol',async()=>{
  const trial=(alpha:boolean)=>sharedGoal('a',Date.now()+10000,randomUUID(),undefined,'default',undefined,true,alpha)
  const cmd={action:'inviteHistory'} as const
  await assert.rejects(trial(false).act(cmd,undefined,0,async()=>{}))
  assert.deepEqual(await trial(true).act(cmd,undefined,0,async()=>{}),{action:'inviteWork',history:true})
})

test('Alpha 2 reviewer note needs two independent grants again, expires, and can be forgotten offline',async()=>{
  const db=new DatabaseSync(':memory:'),secret=randomBytes(32)
  let now=100
  const get=(round:'first'|'return',peer='one')=>reviewerNote(db,()=>secret,peer,round,100000,()=>now)
  const initial=get('first'), next=get('return')
  const done:Work={...sample(),outcome:'accepted',selection:'B',response:{model:false,text:'PRIVATE',source:'SOURCE'}}
  const save={action:'reviewerNote',choice:'save'} as const, show={...save,choice:'show'} as const
  const check=async()=>{}
  await assert.rejects(initial.change(save,{...done,mutual:false},check))
  await assert.rejects(initial.change(save,{...done,selection:undefined},check))
  await initial.change(save,done,check)
  const second=sample()
  second.expires=90000
  assert(!next.view(second,true))
  for(const changed of [{mutual:false},{requestedHistory:false},{closed:'withdrawn' as const},
    {request:{model:false as const,text:'question'}}]){
    await assert.rejects(next.change(show,{...second,...changed},check))
  }
  await assert.rejects(next.change(show,second,async()=>{throw Error('Withdrawal')}))
  assert(!next.view(second,true))
  const other=get('return','two')
  await assert.rejects(other.change(show,second,check))
  assert(!other.view(second,true))
  await next.change(show,second,check)
  assert.match(next.view(second,true)!,/reviewed a list/)
  assert.doesNotMatch(next.view(second,true)!,/PRIVATE|SOURCE/)
  assert(!next.view(second,false))
  assert(!next.view(second,true))
  await next.change(show,second,check)
  now+=30000
  assert(!next.view(second,true))
  await next.change(show,second,check)
  assert(!next.view({...second,mutual:false},true))
  await assert.rejects(next.change(show,second,async()=>{now=second.expires}))
  await next.change({...save,choice:'forget'},undefined,async()=>{throw Error('Must not contact peer')})
  assert.equal(db.prepare('SELECT * FROM lessons').all().length,0)
  db.close()
})

test('Alpha 2 facilitator stops on each individual refusal and obtains three fresh answers',async()=>{
  const {consent}=await import('../scripts/workshop-learning.ts')
  for(const missing of [0,1,2]){
    let count=0
    assert(!await consent(async()=>count++===missing?'':'yes'))
    assert.equal(count,missing+1)
  }
  assert(await consent(async()=>'yes'))
  assert(!await consent(async()=>'no'))
})
