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
  return 'I support '+[...ids].join(', ')+'. You may share the choice.'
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
  const cmd={action:'propose',goal:'Choose a format',labels:['Audiolibro','Guía PDF'],options:'AB'} as const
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
  await assert.rejects(b.act({action:'contribute',options:'D'},incoming,0,check))
  assert((await b.act({action:'contribute',options:'A'},incoming,0,check))?.action==='replyWork')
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
