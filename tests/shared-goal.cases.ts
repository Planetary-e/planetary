import { contactWindow, workshopRouting } from '../src/workshop-routing.ts'
import type { ChannelView } from '../src/contracts.ts'
import { directory, pair, round } from '../scripts/workshop-pair.ts'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'
import { applyMessage, begin, decide, projectMessage, type Work } from '../src/collaboration.ts'
import { sharedGoal, assess } from '../src/shared-goal.ts'
import { alexAddress, samAddress, type Message } from '../src/mail.ts'
import { human } from '../src/work-api.ts'

const body='Available A, C, D. You may share the choice.'
function fixture() {
  const thread=randomUUID(), now=Date.now(), expires=now+120000
  const w:Work={id:randomUUID(),expires,shared:true,criteria:'ABC',offer:{id:randomUUID(),model:false,text:'Offer'},
    invitation:randomUUID(),decision:'accepted',task:randomUUID(),request:{model:false,text:'Question'},
    response:{model:false,text:'ABD',source:'Roster'}}
  const reply:Message={id:randomUUID(),from:samAddress,to:alexAddress,channel:'email',body,thread}
  const inbox=[reply],out:Message[]=[]
  const trial=sharedGoal('a',expires,thread,{async send(m){out.push(m)},async replies(){return inbox}})
  const check=async()=>{}
  async function review(){
    await trial.act({action:'askVenue'},w,1,check)
    await trial.act({action:'readVenue'},w,1,check)
    const token=trial.view(w,1).review!.token
    return {action:'shareChoice' as const,token,option:'A'}
  }
  return {thread,now,w,reply,inbox,out,trial,check,review}
}

test('Alpha 1 keeps the two original paths exclusive',async()=>{
  const {w,now}=fixture()
  const original=begin('a',{action:'objective',objective:'Choose',criteria:'One slot'},now)
  const mail={connection:async()=>({status:'pending'})} as unknown as Parameters<typeof human>[2]
  const invite={action:'inviteHuman',body:'A question'} as const
  await assert.rejects(human({...original,offer:w.offer},invite,mail,()=>{}))
  await human(original,invite,mail,()=>{})
  assert.throws(()=>decide({...original,offer:w.offer},'a',{action:'inviteWork',history:false},now))
})

test('same goal and roster, only venue changes the decision. Missing or ambiguous evidence stops',()=>{
  const {thread,w,now,reply}=fixture()
  for(const [text,expected] of [
    [body,'A'],['Available B, C, D. You may share the choice.','B'],
    ['Available C, D. You may share the choice.',undefined],
    ['Available A, B. You may share the choice.',undefined],
    ['I decline',undefined],['Available A.',undefined],[body+' Except A.',undefined]
  ] as const) assert.equal(assess(w.id,w,thread,[{...reply,body:text}],now),expected)
  assert.equal(assess(w.id,w,thread,[],now),undefined)
  assert.equal(assess(w.id,w,randomUUID(),[reply],now),undefined)
  assert.throws(()=>assess(randomUUID(),w,thread,[reply],now))
  assert.throws(()=>assess(w.id,w,thread,[reply],w.expires))
  for(const change of [{closed:'withdrawn' as const},{response:undefined},{declined:true}])
    assert.throws(()=>assess(w.id,{...w,...change},thread,[reply],now))
})

test('pending reviews are single use, bound to this goal, version, choice and fresh peer and mail checks',async()=>{
  for(const failure of ['changed','withdrawn','another goal','wrong option','stale','unavailable','expired','substitution']){
    const {w,inbox,trial,review,check}=fixture()
    const cmd=await review()
    const refresh=async()=>{
      if(failure==='withdrawn')inbox.push({...inbox[0],id:randomUUID(),body:'Withdraw'})
      if(failure==='unavailable')throw Error('Closed')
      if(failure==='expired')w.expires=Date.now()
      if(failure==='substitution')inbox[0].id=randomUUID()
    }
    if(failure==='another goal')w.id=randomUUID()
    if(failure==='changed')inbox[0].body='I decline.'
    if(failure==='wrong option')cmd.option='B'
    await assert.rejects(trial.act(cmd,w,failure==='stale'?2:1,refresh))
    await assert.rejects(trial.act(cmd,w,1,check))
  }
})

test('no repeat after refusal, no raw review command or extra outbound fields',async()=>{
  const {w,inbox,out,trial,check,review}=fixture()
  inbox[0].body='No thanks.'
  const cmd=await review()
  assert(!trial.view(w,1).review?.option)
  await assert.rejects(trial.act(cmd,w,1,check))
  await assert.rejects(trial.act({action:'askVenue'},w,1,check))
  await assert.rejects(trial.act({action:'reviewWork',reason:'A',accept:true},w,1,check))
  await assert.rejects(trial.act({...cmd,body} as typeof cmd,w,1,check))
  assert.equal(out.length,1)
})

test('only the authorized ID crosses the peer projection and only in the right task',async()=>{
  const {w,trial,check,review,now}=fixture()
  const cmd=await review()
  const step=await trial.act(cmd,w,1,check)
  assert(step?.action==='reviewWork')
  const peer={...w,criteria:undefined,id:randomUUID()}
  const kind=decide(w,'a',step,now)!
  const nonce=randomUUID()
  const packet=projectMessage(w,'a',kind,nonce,now)
  assert.deepEqual(packet,{kind:'selection',nonce,invitation:w.invitation,offer:w.offer!.id,task:w.task,option:'A'})
  for(const change of [{task:randomUUID()},{body},{option:'C'},{option:'A '+body}])
    assert.throws(()=>applyMessage(peer,'b',{...packet,...change},now))
  applyMessage(peer,'b',packet,now)
  assert.equal(peer.selection,'A')
  assert.throws(()=>applyMessage(peer,'b',packet,now))
})

test('workshop directory has one dual responsibility and no implicit contact or consent',async()=>{
  for(const variant of [0,1] as const) {
    const {offers,cards,target}=round(variant)
    const display=await directory(offers,false)
    assert.equal(display.suggestion,undefined)
    assert.equal(offers.length,3)
    assert.match(offers[target-1],/coordinate tools and volunteer shifts|manage repair session staffing/)
    for(const card of Object.values(cards)){
      assert.equal(card.match(/^[A-D] · /gm)?.length,4)
      assert(!display.text.includes(card))
    }
  }
  for(const first of ['email','planetary'] as const){
    const config={first,variant:0 as const,rank:false}
    const noRoute=async()=>assert.fail('Unapproved session started')
    assert.deepEqual(await pair(config,{consent:async()=>false,choose:noRoute,observe:noRoute}),[])
    const stopped=await pair(config,{consent:async()=>true,choose:async()=>0,observe:noRoute})
    assert.equal(stopped.length,1)
    assert(!stopped[0].completed)
    const missed=await pair(config,{consent:async()=>true,choose:async text=>{
      const line=text.split('\n').find(line=>/another group|room reservations/.test(line))!
      return Number(line[0])
    },observe:noRoute})
    assert.deepEqual(missed.map(m=>m.arm),first==='email'?['email','planetary']:['planetary','email'])
    assert(missed.every(m=>!m.selected&&!m.completed&&m.outcome==='unresolved'))
  }
})

test('offers require both checks and cannot outlive the workshop',()=>{
  const cmd={action:'openWindow',minutes:1,tools:true,roster:true} as const
  assert.equal(contactWindow(cmd,90000,1),60001)
  assert.equal(contactWindow({...cmd,minutes:10},90000,1),90000)
  for(const extra of [{roster:false},{tools:false},{minutes:2},{minutes:0},{other:true}]){
    assert.throws(()=>contactWindow({...cmd,...extra},90000,1))
  }
  assert.throws(()=>contactWindow(cmd,90000,90000))
})

test('one live match at a time, keeping checks fixed and requiring an explicit refusal',()=>{
  const deadline=Date.now()+60000
  const routes=workshopRouting(deadline)
  const channel:ChannelView={stage:'matched',verified:false,unavailable:false,closing:false,pending:false}
  const objective={action:'objective',objective:'Choose',criteria:'ABC'} as const
  const work=new Map<string,Work>()
  const request=(name:string)=>routes.authorize(name,{action:'requestChannel'})
  for(const name of ['lee','mina','noa']){
    routes.add(name,()=>({work:work.get(name),channel}))
    if(name!=='lee')assert.throws(()=>routes.authorize(name,{...objective,criteria:'AC'}))
    routes.authorize(name,objective)
    work.set(name,{id:randomUUID(),shared:true,criteria:'ABC',expires:deadline})
  }
  assert.throws(()=>request('lee'))
  channel.matchUntil=Date.now()-1
  assert.throws(()=>request('lee'))
  channel.matchUntil=deadline
  channel.pending=true
  assert.throws(()=>request('mina'))
  channel.pending=false
  request('mina')
  assert.throws(()=>request('noa'))
  assert.throws(()=>routes.authorize('noa',{action:'askVenue'}))
  const mina=work.get('mina')!
  mina.closed='expired'
  assert.throws(()=>request('noa'))
  delete mina.closed
  mina.decision='declined'
  assert.equal(routes.view().current,undefined)
  assert.throws(()=>request('mina'))
  mina.closed='withdrawn'
  request('noa')
  assert.equal(routes.view().current,'noa')
  assert.throws(()=>routes.authorize('mina',{action:'askVenue'}))
  const noa=work.get('noa')!
  noa.declined=true
  noa.response=fixture().w.response
  assert.throws(()=>request('lee'))
})
