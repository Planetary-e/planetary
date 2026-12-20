import { collectEvidence, roleCard, roles, verifySession } from '../scripts/workshop-community.ts'
import { peerAllows, projectRequest, resultRequest, withPermission } from '../src/result-mail.ts'
import { goalMemory } from '../src/goal-memory.ts'
import { notebook } from '../src/memory.ts'
import { clarifyNeed, interpretNeed, warning } from '../src/requirement.ts'
import { compareNeed, type Rule } from '../src/feasibility.ts'
import { alternative, approval, mailSuggestion, openSource, renewedSource, renewedText, suggestionSource, supportsRevision } from '../src/negotiation.ts'
import { cases as proposalCases } from './proposal-fixtures.ts'
import { decode, encode, inspectProposal, proposalSource } from '../src/proposal.ts'
import { DatabaseSync } from 'node:sqlite'
import { randomBytes } from 'node:crypto'
import { workshopLearning, type LessonAction, type Round } from '../src/workshop-learning.ts'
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

function lessons(){
  const {w,now,check}=fixture()
  const main=new DatabaseSync(':memory:'),roles=new DatabaseSync(':memory:'),secret=randomBytes(32)
  const db={close(){main.close();roles.close()}}
  let time=now
  const open=(round:Round,binding='enrollment')=>workshopLearning(main,roles,()=>secret,binding,round,w.expires,()=>time)
  const first=open('workshop')
  const done:Work={...w,mutual:true,requestedHistory:true,selection:'A',outcome:'accepted'}
  const second:Work={...w,mutual:true,requestedHistory:true,task:undefined,request:undefined,response:undefined}
  const cmd=(choice:LessonAction)=>({action:'workshopLesson' as const,choice})
  const save=(choice:LessonAction)=>first.change(cmd(choice),done,check)
  return {db,roles,first,open,cmd,save,done,second,check,advance(ms:number){time+=ms},expire(){time=w.expires}}
}

test('role history requires both approvals, a fresh check and the original enrollment',async()=>{
  const {db,first,open,cmd,save,done,second,check,advance,expire}=lessons()
  try{
    const stop=async()=>{throw Error('offline')}
    await assert.rejects(first.change(cmd('rememberRoles'),{...done,mutual:false},check))
    await assert.rejects(first.change(cmd('rememberRoles'),done,stop))
    await save('rememberRoles')
    const next=open('pickup'),another=open('pickup','different')
    const read=cmd('reviewRoles')
    assert(!next.view(second,true)?.roles)
    await assert.rejects(next.change(read,{...second,mutual:false},check))
    await assert.rejects(next.change(read,second,stop))
    await another.change(read,second,check)
    assert(!another.view(second,true)?.roles)
    await next.change(read,second,check)
    assert(next.view(second,true)?.roles)
    assert(!next.view(second,true)?.changed)
    assert(next.view({...second,offer:{...second.offer!,text:'I can check the van only.'}},true)?.changed)
    assert(!next.view({...second,request:done.request},true)?.roles)
    assert(!next.view(second,false)?.roles)
    assert(!next.view({...second,closed:'withdrawn'},true)?.roles)
    assert(!next.view({...second,mutual:false},true)?.roles)
    advance(30000)
    assert(!next.view(second,true)?.roles)
    expire()
    assert(!next.view(second,true))
    await assert.rejects(next.change(read,second,check))
  }finally{db.close()}
})

test('personal, relationship and method effects stay separate and rollback restores no deleted notes',async()=>{
  for(const flags of [0,1,2,4,7]){
    const {db,open,cmd,save,second,check}=lessons()
    try{
      if(flags&1)await save('saveLimit')
      if(flags&2)await save('rememberRoles')
      if(flags&4)await save('adoptCheck')
      const next=open('pickup')
      const before=next.view(undefined,false)!
      assert.equal(before.affordable,flags&1?'ACD':undefined)
      assert(!before.roles)
      if(flags&1){
        await next.change(cmd('correctLimit'),undefined,check)
        assert.equal(next.view(undefined,false)?.affordable,'CD')
        await next.change(cmd('forgetLimit'),undefined,check)
      }
      await next.change(cmd('reviewRoles'),second,check)
      assert.equal(!!next.view(second,true)?.roles,!!(flags&2))
      await next.change(cmd('forgetRoles'),second,check)
      const impossible={...second,criteria:'AC',response:{model:false as const,text:'BD',source:'Vehicle log'}}
      assert.equal(next.view(impossible,true)?.overlap,flags&4?'':undefined)
      if(flags&4)await next.change(cmd('restoreManual'),second,check)
      const reload=open('pickup')
      await reload.change(cmd('reviewRoles'),second,check)
      const restored=reload.view(impossible,true)!
      assert(!restored.roles&&!restored.limit&&!restored.enabled&&restored.overlap===undefined)
    }finally{db.close()}
  }
})

test('all four-slot pairs against a manual intersection, before, during and after the revised method',async()=>{
  const {db,open,cmd,save,second,check}=lessons()
  try{
    const slots=(mask:number)=>[...'ABCD'].filter((_,i)=>mask&(1<<i)).join('')||'none'
    const next=open('pickup')
    for(const phase of ['baseline','revised','restored']){
      if(phase==='revised')await save('adoptCheck')
      if(phase==='restored')await next.change(cmd('restoreManual'),second,check)
      let stops=0,misses=0
      for(let a=0;a<16;a++)for(let b=0;b<16;b++){
        const w={...second,criteria:slots(a),response:{model:false as const,text:slots(b),source:'Vehicle log'}}
        const common=next.view(w,true)?.overlap
        if(phase==='revised')assert.equal(common,a&b?slots(a&b):'')
        else assert.equal(common,undefined)
        if(common===''){stops++;if(a&b)misses++}
      }
      assert.equal(stops,phase==='revised'?81:0)
      assert.equal(misses,0)
    }
  }finally{db.close()}
})

test('method review never opens a role note and erasure works even when it cannot be opened',async()=>{
  const {db,roles,open,save,second,check,cmd}=lessons()
  try{
    await save('adoptCheck')
    await save('rememberRoles')
    // An unreadable fixture would fail if ordinary snapshots opened its contents.
    roles.exec("UPDATE lessons SET sealed=X'00'")
    const next=open('pickup')
    assert(next.view(undefined,false)?.enabled)
    assert(!next.view(second,true)?.roles)
    await next.change(cmd('forgetRoles'),undefined,check)
    assert.equal(roles.prepare('SELECT count(*) AS n FROM lessons').get()!.n,0)
    assert(next.view(undefined,false)?.enabled)
  }finally{db.close()}
})

test('normal invitation and ordinary acceptance give no permission to remember a role',async()=>{
  const {w,check}=fixture()
  const b=sharedGoal('b',w.expires,undefined,undefined,'default','workshop')
  const noHistory={...w,requestedHistory:false}
  await assert.rejects(b.act({action:'acceptHistory'},noHistory,1,check))
  const allowed=await b.act({action:'acceptHelp'},{...w,requestedHistory:true},1,check)
  assert.deepEqual(allowed,{action:'decideWork',history:false,accept:true})
  const ordinary=sharedGoal('a',w.expires,randomUUID())
  await assert.rejects(ordinary.act({action:'inviteHistory'},w,1,check))
})

function support(ids:string){
  return 'I checked and support '+[...ids].join(', ')+'. You may share the choice.'
}

function choiceFixture(labels=['Red','Green','Blue','Gold'],goal='Choose a display color') {
  const {w,now,reply,thread,inbox,out,check}=fixture()
  const objective=encode({goal,labels})
  Object.assign(w,{objective,request:{text:objective,model:false},response:{text:'ABD',source:proposalSource,model:false}})
  const trial=sharedGoal('a',w.expires,thread,{async send(m){out.push(m)},async replies(){return inbox}},'default',undefined,true)
  const solve=(alex:string,lee:string,sam:string)=>{
    const work={...w,criteria:alex,response:{...w.response!,text:lee}}
    return assess(w.id,work,thread,[{...reply,body:support(sam)}],now,true)
  }
  return {w,trial,solve,now,reply,thread,inbox,out,check}
}

test('each person is decisive in each of the four proposal fixtures',()=>{
  for(const {labels,goal,alex,lee,sam,key} of proposalCases){
    const {solve}=choiceFixture(labels,goal)
    const inputs:[string,string,string]=[alex,lee,sam]
    assert.equal(solve(...inputs),key)
    for(let i=0;i<3;i++){
      const changed:[string,string,string]=[...inputs]
      changed[i]='ABCD'
      assert.equal(solve(...changed),undefined)
      const other=[...'ABCD'].find(id=>!inputs[i].includes(id))!
      changed[i]=other
      assert.equal(solve(...changed),other)
    }
  }
})

test('all non-empty approvals for two to four alternatives match an independent bitwise checklist',()=>{
  const ids=(mask:number)=>[...'ABCD'].filter((_,i)=>mask&(1<<i)).join('')
  let total=0
  for(const count of [2,3,4]){
    const {solve}=choiceFixture(['Birch','Cherry','Pear','Pine'].slice(0,count))
    const n=1<<count
    for(let a=1;a<n;a++)for(let b=1;b<n;b++)for(let c=1;c<n;c++){
      const agreed=ids(a&b&c)
      assert.equal(solve(ids(a),ids(b),ids(c)),agreed.length===1?agreed:undefined)
      total++
    }
  }
  assert.equal(total,3745)
})

test('fresh goal, finite options, no mixed modes and no silent truncation',async()=>{
  const {trial,check,w}=choiceFixture()
  const cmd={action:'propose',checked:true,goal:'Choose a format',labels:['Audiolibro','Guía PDF'],options:'AB'} as const
  const proposed={...cmd,labels:[...cmd.labels]}
  const step=await trial.act(proposed,undefined,0,check)
  assert(step?.action==='objective')
  assert.deepEqual(decode(step.objective),{goal:cmd.goal,labels:cmd.labels})
  for(const change of [{options:'C'},{options:'AA'},{options:'none'},{labels:['A']},{labels:['A','B','C','D','E']},
      {labels:['Guide','guide']},{labels:['é','e\u0301']},{labels:['a',' ']},{goal:'x\ny'},{extra:'forward'},
      {goal:'文'.repeat(90)}]){
    await assert.rejects(trial.act({...proposed,...change},undefined,0,check))
  }
  await assert.rejects(trial.act(proposed,w,0,check))
  await assert.rejects(trial.act({action:'startGoal',options:'AB'},undefined,0,check))
  await assert.rejects(fixture().trial.act(proposed,undefined,0,check))
  const b=sharedGoal('b',w.expires,undefined,undefined,'default',undefined,true)
  const incoming={...w,objective:undefined,criteria:undefined,response:undefined,request:{text:step.objective,model:false as const}}
  await assert.rejects(b.act({action:'contribute',checked:true,options:'D'},incoming,0,check))
  assert((await b.act({action:'contribute',checked:true,options:'A'},incoming,0,check))?.action==='replyWork')
  assert(inspectProposal({...w,request:incoming.request}).invalid)
})

test('no overlap blocks email, changed evidence invalidates release, no second send',async()=>{
  const {trial,w,reply,check,out,thread,now}=choiceFixture(['PDF','Print','Audio'])
  w.criteria='AB'
  w.response!.text='C'
  await assert.rejects(trial.act({action:'askVenue'},w,1,check))
  assert.equal(out.length,0)
  w.response!.text='AC'
  await trial.act({action:'askVenue'},w,1,check)
  assert.equal(out.length,1)
  await assert.rejects(trial.act({action:'askVenue'},w,1,check))
  for(const body of ['I decline',support('AD'),support('AA'),support('A')+' Except A.',support('A').split('.')[0],'Available A. You may share the choice.']){
    assert.equal(assess(w.id,w,thread,[{...reply,body}],now,true),undefined)
  }
  reply.body=support('A')
  await trial.act({action:'readVenue'},w,1,check)
  const review=trial.view(w,1).review!
  assert.equal(review.option,'A')
  reply.body='I withdraw.'
  await assert.rejects(trial.act({action:'shareChoice',option:'A',token:review.token},w,1,check))
})

const newIdea='Accessible recording'
const suggestion='I suggest "'+newIdea+'". Share this name with Lee and ask me once about the revision.'

test('a suggestion needs specific permission and an unused unambiguous name',()=>{
  const {thread,reply}=fixture()
  const labels=['Guide','Map']
  const parse=(body:string)=>mailSuggestion([{...reply,body}],thread,labels)
  assert.equal(parse(suggestion),newIdea)
  for(const body of ['I suggest "Accessible recording".',suggestion+' Except tomorrow.',suggestion+'\nI withdraw.',
    suggestion.replace(newIdea,'New name'),suggestion.replace(newIdea,'Guide'),suggestion.replace('Lee','Sam'),
    suggestion.replace(newIdea,'A\nprivate note'),suggestion.replace('".','"!')])assert(!parse(body))
  for(const value of ['',' GUIDE','map','M\u200bap','a'.repeat(65)])assert.throws(()=>alternative(value,labels))
  assert(!mailSuggestion([{...reply,body:suggestion}],randomUUID(),labels))
})

async function offered(){
  const f=choiceFixture()
  f.w.response!.source=openSource
  f.reply.body=suggestion
  await f.trial.act({action:'askVenue'},f.w,1,f.check)
  await f.trial.act({action:'readVenue'},f.w,1,f.check)
  const review=f.trial.view(f.w,1).review!
  assert.equal(review.suggestion,newIdea)
  assert(!review.option)
  const cmd={action:'supportRevision' as const,checked:true as const,label:newIdea,token:review.token}
  return {...f,cmd}
}

test('permission for a suggestion cannot survive an edit, another message, a stale review or peer closure',async()=>{
  for(const changed of ['label','token','revision','reply','withdrawal','peer']){
    const {w,inbox,reply,trial,cmd,out}=await offered()
    if(changed==='label')cmd.label='Another idea'
    if(changed==='token')cmd.token=randomUUID()
    if(changed==='reply')reply.body='Withdrawn'
    if(changed==='withdrawal')inbox.push({...reply,id:randomUUID(),body:'Stop'})
    await assert.rejects(trial.act(cmd,w,changed==='revision'?2:1,async()=>{if(changed==='peer')throw Error('Closed')}))
    assert.equal(out.length,1)
  }
  const {trial,w,reply,check}=choiceFixture()
  reply.body=suggestion
  await trial.act({action:'askVenue'},w,1,check)
  await trial.act({action:'readVenue'},w,1,check)
  assert(!trial.view(w,1).review?.suggestion)
  assert.throws(()=>decide(w,'a',{action:'clarifyWork',model:false,text:newIdea},Date.now()))
})

test('old choices and unrelated follow-up IDs cannot authorize the revision on either node',()=>{
  const {w,now}=choiceFixture()
  const peer:Work={...w,objective:undefined,criteria:undefined}
  w.response!.source=openSource
  const nonce=randomUUID()
  const project=(work:Work,side:'a'|'b',kind:string)=>projectMessage(work,side,kind,nonce,now)
  const prior=project({...w,outcome:'accepted',selection:'A'},'a','selection')
  decide(w,'a',{action:'clarifyWork',text:newIdea,model:false},now)
  const question=project(w,'a','clarification')
  for(const text of ['red',' Replaced','x'.repeat(65),'as\nif']){
    assert.throws(()=>applyMessage(peer,'b',{...question,question:{text,model:false}},now))
  }
  applyMessage(peer,'b',question,now)
  const approve={action:'reviewWork',accept:true,reason:'revision'} as const
  assert.throws(()=>decide(w,'a',approve,now))
  assert.throws(()=>applyMessage(peer,'b',prior,now))
  decide(peer,'b',{action:'answerWork',text:renewedText,source:renewedSource,model:false},now)
  const answer=project(peer,'b','clarified')
  assert.throws(()=>applyMessage(w,'a',{...answer,follow:randomUUID()},now))
  applyMessage(w,'a',answer,now)
  assert.throws(()=>decide(w,'a',{...approve,reason:'A'},now))
  decide(w,'a',approve,now)
  const notice=project(w,'a','selection')
  assert.throws(()=>applyMessage(peer,'b',{...notice,follow:randomUUID()},now))
  applyMessage(peer,'b',notice,now)
  assert.equal(peer.selection,'revision')
  assert.throws(()=>applyMessage(peer,'b',notice,now))
})

test('one recontact only, requiring both fresh approvals with no intervening withdrawal',async()=>{
  for(const mode of ['withdrawBefore','withdrawAfter','edited','task','expired','stale','ok']){
    const {trial,cmd,w,now,reply,out,check,inbox,thread}=await offered()
    const question=await trial.act(cmd,w,1,check)
    assert(question?.action==='clarifyWork')
    decide(w,'a',question,now)
    await assert.rejects(trial.act({action:'askVenue'},w,2,check))
    w.clarification!.answer={model:false,text:renewedText,source:renewedSource}
    if(mode==='edited'||mode==='task'||mode==='expired'){
      if(mode==='edited')reply.body='Withdrawn'
      if(mode==='task')w.task=randomUUID()
      if(mode==='expired')w.expires=Date.now()-1
      await assert.rejects(trial.act({action:'askVenue'},w,3,check))
      assert.equal(out.length,1)
      continue
    }
    if(mode==='withdrawBefore'){
      inbox.push({...reply,id:randomUUID(),body:'Withdraw'})
      await assert.rejects(trial.act({action:'askVenue'},w,3,check))
      assert.equal(out.length,1)
      continue
    }
    await trial.act({action:'askVenue'},w,3,check)
    assert.equal(out.length,2)
    assert.equal(out[1].reviewedReply,reply.id)
    await assert.rejects(trial.act({action:'askVenue'},w,3,check))
    const line=out[1].body.split('\n').at(-1)!
    const fresh={...reply,id:randomUUID(),body:line}
    const code=line.split(' ')[5].slice(0,-1)
    assert.equal(approval(code),line)
    for(const body of [support('A'),approval('wrong'),line+' except Monday','I decline']){
      assert(!supportsRevision([reply,{...fresh,body}],thread,code,reply))
    }
    inbox.push(fresh)
    await trial.act({action:'readVenue'},w,3,check)
    const review=trial.view(w,3).review!
    const release={action:'shareChoice' as const,option:'revision',token:review.token}
    if(mode==='withdrawAfter')inbox.push({...reply,id:randomUUID(),body:'Withdraw'})
    if(mode==='stale')release.token=cmd.token
    if(mode==='ok')assert.equal((await trial.act(release,w,3,check))?.action,'reviewWork')
    else await assert.rejects(trial.act(release,w,3,check))
    await assert.rejects(trial.act(release,w,3,check))
  }
})

test('uncertain revision email cannot be retried or treated as an approval',async()=>{
  const {w,now,thread,reply,check}=choiceFixture()
  w.response={model:false,source:suggestionSource,text:newIdea}
  let sends=0
  const trial=sharedGoal('a',w.expires,thread,{
    async send(message){
      sends++
      reply.body=message.body.split('\n').at(-1)!
      throw Error('Delivery unknown')
    },
    async replies(){return [reply]}
  },'default',undefined,true)
  const question=await trial.act({action:'supportRevision',checked:true,label:newIdea},w,1,check)
  assert(question?.action==='clarifyWork')
  decide(w,'a',question,now)
  w.clarification!.answer={model:false,text:renewedText,source:renewedSource}
  await assert.rejects(trial.act({action:'askVenue'},w,3,check),/Delivery unknown/)
  assert.equal(trial.view(w,3).uncertain,true)
  assert(!trial.view(w,3).invitation)
  await assert.rejects(trial.act({action:'askVenue'},w,3,check))
  await assert.rejects(trial.act({action:'readVenue'},w,3,check))
  assert.equal(sends,1)
  assert(!w.selection)
})

test('private check compared with accepting every suggestion, including ambiguous evidence',()=>{
  const examples:[Rule,string,string,'fits'|'conflict'|'unknown'][]=[
    ['need','absent','','conflict'],['need','present','','fits'],['need','','','unknown'],
    ['avoid','absent','','fits'],['avoid','present','','conflict'],['avoid','maybe','','unknown'],
    ['max','80','65','conflict'],['max','65','65','fits'],['max','0','65','fits'],
    ['min','15','16','conflict'],['min','16','16','fits'],['min','17','16','fits']
  ]
  let baseline=0,correct=0
  for(const [rule,fact,bound,expected] of examples){
    if(expected==='fits')baseline++
    if(compareNeed(rule,fact,bound)===expected)correct++
  }
  assert.equal(baseline,6)
  assert.equal(correct,12)
  for(const bad of ['',' 5','5 ','01','+1','-2','3.5','11 kg','2e3','1,000','10000000','€10']){
    assert.equal(compareNeed('max',bad,'100'),'unknown')
    assert.equal(compareNeed('min','10',bad),'unknown')
  }
})

test('only an affirmative local check for the current follow-up can authorize support',async()=>{
  const {w,check,trial}=choiceFixture()
  w.response={model:false,source:suggestionSource,text:newIdea}
  const cmd={action:'supportRevision',label:newIdea,checked:true} as const
  for(const data of [{checked:undefined},{checked:false},{need:'private'},{fact:'private'}]){
    await assert.rejects(trial.act({...cmd,...data} as typeof cmd,w,1,check))
  }
  const question=await trial.act(cmd,w,1,check)
  assert(question?.action==='clarifyWork')
  assert.deepEqual(question,{action:'clarifyWork',model:false,text:newIdea})
  decide(w,'a',question,Date.now())
  const b=sharedGoal('b',w.expires,undefined,undefined,'default',undefined,true)
  const accept={action:'acceptRevision',checked:true,follow:w.clarification!.id} as const
  for(const data of [{checked:undefined},{checked:false},{follow:randomUUID()},{need:'private'}]){
    await assert.rejects(b.act({...accept,...data} as typeof accept,w,2,check))
  }
  assert.deepEqual(await b.act(accept,w,2,check),{action:'answerWork',model:false,text:renewedText,source:renewedSource})
  assert.deepEqual(await b.act({action:'refuseRevision'},w,2,check),{action:'declineClarification'})
})

test('mail requires a fresh self-report, which alone cannot prove feasibility',()=>{
  const {thread,reply,w,now}=choiceFixture()
  reply.body='I support A. You may share the choice.'
  assert(!assess(w.id,w,thread,[reply],now,true))
  const code='abcde123'
  for(const body of ['I support revision '+code+'. You may share the decision.',
    approval(code)+' My private reason', 'I decline.', 'I checked but cannot tell.']){
    assert(!supportsRevision([{...reply,body}],thread,code))
  }
  // An owner who skips the private check can still send exactly the same line.
  assert.equal(compareNeed('need','absent'),'conflict')
  assert(supportsRevision([{...reply,body:approval(code)}],thread,code))
})

test('unchecked menu commands and private data in a proposal are rejected',async()=>{
  const {w,check,trial}=choiceFixture()
  const a={action:'propose',goal:'Choose a format',labels:['Paper','Digital'],options:'A',checked:true} as const
  const b=sharedGoal('b',w.expires,undefined,undefined,'default',undefined,true)
  const peer={...w,objective:undefined,criteria:undefined,response:undefined}
  for(const extra of [{checked:false},{checked:undefined},{reason:'private'}]){
    await assert.rejects(trial.act({...a,labels:[...a.labels],...extra} as Parameters<typeof trial.act>[0],undefined,1,check))
    for(const action of ['contribute','allowRevision'] as const){
      await assert.rejects(b.act({action,options:'A',checked:true,...extra} as Parameters<typeof b.act>[0],peer,1,check))
    }
  }
})

test('private review explains signals, preserves unknowns and handles both languages',()=>{
  const text=interpretNeed('I need reflowable text','audio only')!
  assert.match(clarifyNeed(text),/reflowable text/)
  assert.match(warning(text,'Audio-only guide')!,/audio only/)
  assert(warning(text,'Guide without reflowable text'))
  assert(!warning(text,'Spoken recording'))
  assert(!warning(text,'Audiology only'))
  assert(warning(interpretNeed('Necesito subtítulos')!,'Cine sin subtítulos'))
  assert(warning(interpretNeed('Evito escaleras')!,'Dos escaleras'))
  assert(!warning(interpretNeed('I avoid stairs')!,'Upstairs'))
  const cap=interpretNeed('Puedo gastar hasta €65')!
  assert(warning(cap,'Item €66 delivered'))
  for(const option of ['€65','€5','€60.99','€100,00','€0100','100 USD','100 seats'])
    assert(!warning(cap,option))
  for(const value of ['maybe I need ramps','I need coffee or tea','I need food if hungry','I need no dairy',
      'I do not need subtitles','I need heat. I avoid stairs','I avoid stairs?','I can spend up to €-1',
      'Necesito luz y calor','I need "stairs"','I need a lift\n','I need two\u202elines'])
    assert(!interpretNeed(value))
  assert(!interpretNeed('I need space','???'))
})

test('purpose-specific encrypted memory never carries use, observations or consent into a second goal',()=>{
  const db=new DatabaseSync(':memory:'),key=randomBytes(32)
  let now=Date.now()
  const make=(role:'a'|'b')=>{
    const book=notebook(db,{role,name:'proposal checks',key:()=>key})
    return goalMemory(()=>book,now+7200000,()=>now)
  }
  try{
    const first=make('a')
    const open=(m:typeof first)=>m.change({action:'goalMemory',choice:'open',version:m.view().version})
    open(first)
    const save={action:'goalMemory',choice:'save',approved:true,text:'I avoid PRIVATE STAIRS',cue:'private cue',version:first.view().version} as const
    assert.throws(()=>first.change({...save,extra:'observation'} as typeof save))
    assert.throws(()=>first.change({...save,approved:false} as unknown as typeof save))
    first.change(save)
    const before=first.view()
    assert(!before.using)
    assert.equal(before.note?.expires,now+3600000)
    const sealed=db.prepare('SELECT sealed FROM personal_vault').get()!.sealed as Uint8Array
    assert(!Buffer.from(sealed).includes('PRIVATE'))
    assert.throws(()=>open(make('b')))
    first.change({action:'goalMemory',choice:'use',version:before.version})
    const used=first.view()
    assert(used.using)
    assert.throws(()=>first.verify(before.version))
    first.verify(used.version)
    const next=make('a')
    assert(!next.view().note)
    assert.throws(()=>next.verify(used.version))
    open(next)
    assert(!next.view().using)
    assert.equal(next.view().note?.text,save.text)
    now+=1000
    next.change({...save,choice:'correct',text:'I need daylight',version:next.view().version})
    assert.equal(next.view().note?.expires,before.note?.expires)
    assert.equal(next.view().note?.source,'corrected')
    assert.throws(()=>first.verify(used.version))
    assert(!first.view().using)
    const act=(choice:'use'|'pause'|'resume'|'forget'|'hide')=>
      next.change({action:'goalMemory',choice,version:next.view().version})
    act('use')
    const applied=next.view()
    act('pause')
    assert.throws(()=>next.verify(applied.version))
    assert.throws(()=>act('use'))
    act('resume')
    assert(!next.view().using)
    act('use')
    act('hide')
    assert(!next.view().note)
    open(next)
    act('use')
    const stamp=next.view().version
    now=before.note!.expires
    assert.throws(()=>next.verify(stamp))
    assert(!next.view().note&&!next.view().using)
    next.change({...save,version:next.view().version})
    act('use')
    act('forget')
    assert(!next.view().note&&!next.view().using)
    next.change({...save,version:next.view().version})
    act('use')
    const current={...fixture().w,expires:now+60000}
    const firstUse=next.view(current).version
    assert.throws(()=>next.verify(firstUse,{...current,id:randomUUID()}))
    assert(!next.view().open)
    open(next)
    act('use')
    const previous=next.view(current).version
    assert.throws(()=>next.verify(previous,{...current,closed:'expired'}))
    assert(!next.view().open)
  }finally{db.close()}
})

test('permission for one email result must be explicit, independent and specific to the revision',async()=>{
  const {w,trial,thread,reply,now,check}=choiceFixture()
  reply.body=support('A')+resultRequest
  assert(!assess(w.id,w,thread,[reply],now,true))
  assert(!trial.view(w,1).invitation?.includes(resultRequest))
  w.response!.source=withPermission(openSource,true)
  assert(trial.view(w,1).invitation?.includes(resultRequest))
  assert.equal(assess(w.id,w,thread,[reply],now,true),'A')
  for(const extra of [' Unless busy.',resultRequest,' Also call me.'])
    assert(!assess(w.id,w,thread,[{...reply,body:reply.body+extra}],now,true))
  decide(w,'a',{action:'clarifyWork',model:false,text:newIdea},now)
  w.clarification!.answer={model:false,text:renewedText,source:renewedSource}
  assert(!peerAllows(w))
  const latest={...reply,body:approval('ab123456')+resultRequest}
  assert(!supportsRevision([latest],thread,'ab123456',undefined,peerAllows(w)))
  w.clarification!.answer.source=withPermission(renewedSource,true)
  assert(supportsRevision([latest],thread,'ab123456',undefined,peerAllows(w)))
  await assert.rejects(trial.act({action:'sendResult',token:randomUUID()},w,1,check))
})

test('one result only after release, to the unchanged thread and within both permissions',async()=>{
  for(const mode of ['ok','no request','peer closed','expired','withdrawn','edited','other task','uncertain','restart']){
    const {w,thread,reply,check,inbox,out,now}=choiceFixture()
    w.response!.source=withPermission(proposalSource,true)
    reply.body=support('A')+(mode==='no request'?'':resultRequest)
    const start=()=>sharedGoal('a',w.expires,thread,{
      async replies(){return inbox},
      async send(m){out.push(m);if(mode==='uncertain'&&out.length>1)throw Error('Unknown')}
    },'default',undefined,true)
    const trial=start()
    await trial.act({action:'askVenue'},w,1,check)
    await trial.act({action:'readVenue'},w,1,check)
    const token=trial.view(w,1).review!.token
    const release=await trial.act({action:'shareChoice',option:'A',token},w,1,check)
    assert(!trial.view(w,1).receipt)
    assert(release?.action==='reviewWork')
    decide(w,'a',release,now)
    const receipt=trial.view(w,2).receipt
    if(mode==='no request'){assert(!receipt);continue}
    assert(receipt)
    const cmd={action:'sendResult' as const,token:receipt.token}
    await assert.rejects(trial.act({...cmd,token},w,2,check))
    if(mode==='withdrawn')inbox.push({...reply,id:randomUUID(),body:'Withdraw'})
    if(mode==='edited')reply.body='Decline'
    if(mode==='expired')w.expires=Date.now()-1
    if(mode==='other task')w.task=randomUUID()
    const active=mode==='restart'?start():trial
    const run=()=>active.act(cmd,w,2,async()=>{if(mode==='peer closed')throw Error('Closed')})
    if(mode==='ok'){
      await run()
      assert.equal(out[1].body,receipt.body)
      assert.equal(out[1].reviewedReply,reply.id)
      assert.equal(out[1].thread,thread)
      assert.equal(trial.view(w,2).receipt?.status,'sent')
    }else await assert.rejects(run())
    if(mode==='uncertain')assert.equal(trial.view(w,2).receipt?.status,'uncertain')
    await assert.rejects(run())
    assert.equal(out.length,mode==='ok'||mode==='uncertain'?2:1)
  }
})

test('community trial requires separate role consent before each directory and cannot introduce ranking',async()=>{
  const config={first:'planetary' as const,community:true,variant:0 as const,rank:false}
  const unreachable=async()=>assert.fail('Unapproved action')
  const host={observe:unreachable,verify:unreachable,consent:async()=>true,choose:unreachable}
  await assert.rejects(pair({...config,rank:true},host))
  await assert.rejects(pair(config,{...host,verify:undefined}))
  for(const refuse of roles){
    const seen:string[]=[]
    const records=await pair(config,{...host,consent:async(_,role)=>{
      seen.push(role!)
      return role!==refuse
    }})
    assert.deepEqual(records,[])
    assert.deepEqual(seen,roles.slice(0,roles.indexOf(refuse)+1))
  }
  let directories=0
  const attempt=await pair(config,{...host,
    consent:async(arm,role)=>arm==='planetary'||role!=='venue',
    choose:async text=>{
      directories++
      return Number(text.split('\n').find(line=>line.includes('another group'))![0])
    }
  })
  assert.equal(directories,1)
  assert.equal(attempt.length,1)
  assert(!attempt[0].completed)
})

test('workshop consent and receipt cannot be inferred from matching times or a correct letter',async()=>{
  for(const variant of [0,1] as const){
    const {cards}=round(variant)
    const schedules=roles.map(role=>roleCard(role,variant,cards[role]).split('\n').filter(line=>line.startsWith('Slot ')))
    assert.deepEqual(schedules[0],schedules[1])
    assert.deepEqual(schedules[1],schedules[2])
    assert.equal(new Set(schedules[0]).size,4)
    for(const [index,line] of schedules[0].entries()){
      const time=line.split(' · ')[1], letter='ABCD'[index]
      const good={organizer:time,contributor:time,received:true,permissions:true}
      assert(verifySession(variant,letter,good).verified)
      for(const field of ['organizer','contributor'] as const){
        for(const wrong of ['unknown','',schedules[0][(index+1)%4].split(' · ')[1]]){
          const check=verifySession(variant,letter,{...good,[field]:wrong})
          assert(!check.verified&&!check[field])
        }
      }
      assert(!verifySession(variant,letter,{...good,received:false}).verified)
      assert(!verifySession(variant,letter,{...good,permissions:false}).verified)
      assert(!verifySession(variant?0:1,letter,good).verified)
      assert.throws(()=>verifySession(variant,'?',good))
    }
  }
  const lines=['Saturday 10:00','Saturday 10:00','seen','unknown']
  const result=await collectEvidence(async()=>lines.shift()!)
  assert(!verifySession(0,'A',result).verified)
})

test('Project brief · redisplay requires the original sole email and the same confirmed task',async()=>{
  for(const mode of ['withdraw','replace','different','expired','task','restart']){
    const {w,thread,reply,inbox,out,check,now}=choiceFixture()
    reply.body=support('A')
    const start=()=>sharedGoal('a',w.expires,thread,{
      async replies(){return inbox},async send(m){out.push(m)}
    },'default',undefined,true,true)
    const trial=start()
    await trial.act({action:'askVenue'},w,1,check)
    await trial.act({action:'readVenue'},w,1,check)
    const token=trial.view(w,1).review!.token
    const release=await trial.act({action:'shareChoice',option:'A',token},w,1,check)
    assert(release?.action==='reviewWork')
    await assert.rejects(trial.verifyChoice(w))
    decide(w,'a',release,now)
    await trial.verifyChoice(w)
    if(mode==='withdraw')inbox.push({...reply,id:randomUUID(),body:'Withdraw'})
    if(mode==='replace')reply.id=randomUUID()
    if(mode==='different')reply.body=support('B')
    if(mode==='expired')w.expires=Date.now()-1
    if(mode==='task')w.task=randomUUID()
    const active=mode==='restart'?start():trial
    await assert.rejects(active.verifyChoice(w))
    assert.equal(out.length,1)
  }
})

test('Outcome memory · a receipt, a vote and permission to keep the result are independent',async()=>{
  for(const peer of [false,true])for(const sam of [false,true])for(const receipt of [false,true]){
    const {w,thread,reply,inbox,out,check,now}=choiceFixture()
    w.response!.source=withPermission(proposalSource,receipt?true:undefined,peer?true:undefined)
    reply.body=support('A')+(sam?projectRequest:'')+(receipt?resultRequest:'')
    const trial=sharedGoal('a',w.expires,thread,{async send(m){out.push(m)},async replies(){return inbox}},
      'default',undefined,true,true,true)
    await trial.act({action:'askVenue'},w,1,check)
    assert(out[0].body.includes(projectRequest))
    await trial.act({action:'readVenue'},w,1,check)
    const token=trial.view(w,1).review!.token
    const release=await trial.act({action:'shareChoice',option:'A',token},w,1,check)
    assert(release?.action==='reviewWork')
    decide(w,'a',release,now)
    const until=await trial.verifyChoice(w)
    assert.equal(!!until,peer&&sam)
    assert.equal(!!trial.view(w,2).receipt,receipt)
    if(until){
      assert(until<=Date.now()+86400000&&until>=now+86400000)
      assert.equal(await trial.verifyChoice(w),until)
      const original=reply.body
      reply.body=support('A')+(receipt?resultRequest:'')
      await assert.rejects(trial.verifyChoice(w))
      reply.body=original.replace('support','SUPPORT')
      await assert.rejects(trial.verifyChoice(w))
      reply.body=original
      const prior=w.response!.source
      w.response!.source=withPermission(proposalSource,receipt?true:undefined)
      await assert.rejects(trial.verifyChoice(w))
      w.response!.source=prior
      inbox.push({...reply,id:randomUUID(),body:'Withdraw'})
      await assert.rejects(trial.verifyChoice(w))
    }else if(!sam){
      reply.body=support('A')+projectRequest+(receipt?resultRequest:'')
      await assert.rejects(trial.verifyChoice(w))
    }
  }
})

test('Outcome memory · grants cannot be inferred from free text or applied to other workflows',async()=>{
  const {w,reply,thread,now,check}=choiceFixture()
  for(const suffix of [' Probably keep it.',projectRequest+projectRequest,projectRequest+' Unless I change my mind.']){
    reply.body=support('A')+suffix
    assert.equal(assess(w.id,w,thread,[reply],now,true,true),undefined)
  }
  reply.body=support('A')+projectRequest
  assert.equal(assess(w.id,w,thread,[reply],now,true),undefined)
  const other=sharedGoal('b',w.expires,undefined,undefined,'default',undefined,true,true)
  await assert.rejects(other.act({action:'contribute',checked:true,options:'A',keep:true},w,1,check))
})
