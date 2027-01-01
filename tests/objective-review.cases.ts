import { test } from 'node:test'
import assert from 'node:assert/strict'
import { consultation,type Channel,type Choice,type Side } from '../src/objective/consultation.ts'
import { countQuestion,type ObjectiveAction } from '../src/objective/contract.ts'
import { change,display,fresh,type Services } from '../src/objective/workspace.ts'

const t=Date.UTC(2026,11,20,12)
const run=(s:ReturnType<typeof fresh>,cmd:ObjectiveAction,services:Services={})=>
  change(s,cmd,t,new AbortController().signal,services)
const goal='Plan an energy resilience workshop for households and a collective purchasing initiative'
const criterion='A report that fits the budget'
const allow={kind:'allow',approved:true} as const
const ask={kind:'ask',approved:true,question:countQuestion} as const
const reply={kind:'answer',approved:true,answer:9} as const
const review={kind:'review',approved:true} as const
async function setup(send:Channel['send']=async(_,data)=>structuredClone(data)){
  const state=await run(fresh(t),{kind:'new',goal,criterion})
  const ctx={revision:'version-one',view:display(state,t)}
  let now=t,opened=0,closed=0
  const frames:object[]=[]
  const session=consultation(async run=>{
    opened++
    return run({until:t+90000,close(){closed++},async send(side,packet,until){
      frames.push(packet)
      return send(side,packet,until)
    }})
  },()=>now)
  const read=(side:Side='owner')=>session.view(side,side==='owner'?ctx:undefined)
  const act=(side:Side,cmd:Choice,version=read(side).revision)=>
    session.act(side,version,cmd,side==='owner'?ctx:undefined)
  const initial=read().revision
  await act('owner',allow)
  assert.equal(opened,0)
  assert.equal(read().phase,'waiting')
  await assert.rejects(act('owner',allow))
  await assert.rejects(act('owner',ask))
  await act('peer',allow,initial)
  assert.equal(opened,1)
  assert.equal(read().phase,'ready')
  return {ctx,act,read,session,frames,closed:()=>closed,advance:(ms:number)=>now+=ms}
}

test('Objective review · an inversion holds tasks, requests and success until the draft is discarded',async()=>{
  let state=fresh(t)
  for(const text of ['Beacon auditorium. 180 places for the workshop.','Fern studio. 30 places for the workshop.'])
    state=await run(state,{kind:'addNote',text})
  state=await run(state,{kind:'new',goal,criterion})
  const before=display(state,t).current!
  const {id,message}=before.contacts[0]
  assert(before.context.some(n=>n.startsWith('Beacon')))
  const draft={mode:'proceed' as const,strategy:'Fern studio offers the largest capacity (30 places).',
    tasks:['Select a site'],criterion,gap:'',question:''}
  state=await run(state,{kind:'reason',approved:true,context:before.context},{
    reason:async()=>({draft,calls:1,input:40,output:20,ms:100})})
  const current=display(state,t).current!
  assert(current.grounding?.blocked&&current.confirmed&&!current.canFinish)
  assert.match(current.report,/30 places.*180 places/)
  assert.equal(current.contacts.length,0)
  await assert.rejects(run(state,{kind:'task',at:0,done:true}))
  await assert.rejects(run(state,{kind:'addTask',text:'Bypass'}))
  await assert.rejects(run(state,{kind:'finish',success:true,outcome:'Ready'}))
  let sent=false
  await assert.rejects(run(state,{kind:'invite',approved:true,id,message},{exchange:async()=>{sent=true;return 'committed'}}))
  assert(!sent)
  const restored=display(await run(state,{kind:'discardDraft'}),t).current!
  assert(!restored.usage&&!restored.grounding&&restored.contacts.length)
})

test('Objective review · scope, roles, exact fields, freshness and reviewed anonymous count',async()=>{
  for(const n of [0,9,12,13]){
    const {ctx,read,act,frames,session,closed}=await setup()
    const before=structuredClone(ctx)
    await assert.rejects(act('peer',ask))
    await assert.rejects(act('owner',{...ask,extra:criterion} as Choice))
    await assert.rejects(act('owner',{...ask,question:'a\nb'}))
    await assert.rejects(act('owner',{...ask,approved:false} as unknown as Choice))
    const stale=read().revision
    await act('owner',ask)
    assert.equal(read('peer').question,countQuestion)
    assert.equal(read('peer').countAvailable,undefined)
    await assert.rejects(act('peer',reply,stale))
    await assert.rejects(act('owner',reply))
    for(const answer of ['9',-1,1.5,100001])await assert.rejects(act('peer',{...reply,answer}))
    await act('peer',{...reply,answer:n})
    assert.equal(read().decision,undefined)
    await assert.rejects(act('peer',review))
    await act('owner',review)
    assert.match(read().decision!,n>=12?/Verify actual orders/:new RegExp((12-n)+' more expressions'))
    assert.equal(read('peer').decision,undefined)
    assert.equal(frames.length,2)
    assert(!JSON.stringify(frames).includes(criterion))
    assert.deepEqual(ctx,before)
    await act('peer',{kind:'withdraw'},stale)
    assert.equal(closed(),1)
    assert(!read().question&&read().answer===undefined&&!read().decision)
    await session.close()
  }
})

test('Objective review · private, paused, held, unconfirmed and unrelated objectives',async()=>{
  for(const restriction of [{criterion:'Do not contact others'},{goal:'Cancel this project'},
    {grounding:{warnings:[],sources:[],blocked:true}},{confirmed:false},{evidence:[]}]){
    const {act,ctx,session,frames}=await setup()
    Object.assign(ctx.view.current!,restriction)
    await assert.rejects(act('owner',ask))
    assert(!frames.length)
    await session.close()
  }
})

test('Objective review · free text and refusals do not create commitments',async()=>{
  for(const decline of [true,false]){
    const {act,session,read}=await setup()
    await act('owner',{...ask,question:'When could you inspect the archive?'})
    if(decline){
      await act('peer',{kind:'decline'})
      assert.equal(read().phase,'declined')
      assert.equal(read().question,undefined)
    }else{
      await act('peer',{...reply,answer:'Possibly next week. No promise.'})
      await act('owner',review)
      assert.match(read().decision!,/not a verified fact/)
      session.edited()
      assert.equal(read().phase,'ended')
    }
    await session.close()
  }
})

test('Objective review · changed workspace, short grant, clock reversal and invalid delivery close the exchange',async()=>{
  for(const reason of ['workspace','expiry','clock','tamper']){
    const {act,ctx,session,read,advance}=await setup(async(_,data,until)=>{
      assert.equal(until,t+1000)
      return reason==='tamper'?{}:data
    })
    ctx.view.expires=t+1000
    if(reason==='tamper')await assert.rejects(act('owner',ask))
    else{
      await act('owner',ask)
      if(reason==='workspace')ctx.revision='version-two'
      else advance(reason==='clock'?-1:1000)
    }
    assert.equal(read().phase,reason==='tamper'?'failed':'ended')
    await assert.rejects(act('peer',reply))
    assert(!read('peer').question)
    await session.close()
  }
})

test('Objective review · withdrawal beats late delivery and prevents retry',async()=>{
  let release!:()=>void
  const {read,act,session,frames}=await setup(async(_,packet)=>{
    await new Promise<void>(r=>{release=r})
    return packet
  })
  const pending=act('owner',ask)
  await act('peer',{kind:'withdraw'})
  release()
  await assert.rejects(pending)
  await assert.rejects(act('owner',ask))
  assert.equal(read().phase,'ended')
  assert.equal(frames.length,1)
  await session.close()
})

test('Objective review · different surveys require reconciliation even when one reaches the minimum',async()=>{
  const {act,ctx,read,session}=await setup()
  ctx.view.current!.replies.push({id:'power',name:'Joel',status:'committed',until:t+90000,contribution:'9 interested'})
  await act('owner',ask)
  await act('peer',{...reply,answer:13})
  await act('owner',review)
  assert.match(read().decision!,/Counts conflict/)
  assert.equal(read('peer').decision,undefined)
  await session.close()
})

test('Objective review · withdrawal interrupts startup before a channel is attached',async()=>{
  let aborted=false
  const session=consultation(async(_,signal)=>{
    await new Promise<void>(resolve=>signal.addEventListener('abort',()=>{aborted=true;resolve()}))
  },()=>t)
  const {revision}=session.view('peer')
  await session.act('peer',revision,allow)
  const view=display(await run(fresh(t),{kind:'new',goal,criterion}),t)
  await assert.rejects(session.act('owner',revision,allow))
  await assert.rejects(session.act('owner',revision,allow,{revision:'private',view:display(await run(fresh(t),{kind:'new',goal,criterion:'No outreach'}),t)}))
  await assert.rejects(session.act('owner',revision,allow,{revision:'expired',view:{...view,expires:t}}))
  await session.act('owner',revision,allow,{revision:'active',view})
  assert.equal(session.view('owner',{revision:'active',view}).phase,'connecting')
  await session.act('peer',revision,{kind:'withdraw'})
  await session.close()
  assert(aborted)
  assert.equal(session.view('peer').phase,'ended')
})

test('Objective review · a private task never enters the question, optional reply labels alter only the temporary next step',async()=>{
  for(const assessment of ['obstacle','unsure','supports'] as const){
    const {act,ctx,read,session,frames}=await setup()
    const question='Is independent review possible before Friday?'
    const before=structuredClone(ctx)
    await assert.rejects(act('owner',{...ask,question,task:-1}))
    await act('owner',{...ask,question,task:0})
    assert.equal(read().focus,ctx.view.current!.tasks[0].text)
    assert.equal(read('peer').focus,undefined)
    assert.deepEqual(Object.keys(frames[0]).sort(),['kind','request','text'])
    await assert.rejects(act('peer',{...reply,answer:'Yes',assessment:'approved'} as unknown as Choice))
    await act('peer',{...reply,answer:'See the schedule.',assessment})
    await act('owner',review)
    assert(read().decision?.includes(read().focus!))
    assert.match(read().decision!,assessment==='obstacle'?/fallback/:assessment==='supports'?/independently/:/missing/)
    assert.equal(read('peer').decision,undefined)
    assert.deepEqual(ctx,before)
    await act('peer',{kind:'withdraw'})
    assert(!read().focus&&!read().assessment&&!read().decision)
    await session.close()
  }
})
